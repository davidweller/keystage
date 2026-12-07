#!/usr/bin/env node
/**
 * Keystage — Household, Parent & Student Account Bootstrap Script
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local
 * (or process.env), reuses the seeded household (from tggs_ks3_syllabus.sql),
 * and creates/updates:
 *   1. Parent Auth user (email + password) + public.profiles (role = 'parent')
 *   2. Student Auth user (<username>@student.keystage.local + pin-<PIN>) +
 *      public.profiles (role = 'student') + public.student_settings
 *
 * Usage:
 *   pnpm bootstrap:household
 *   # or non-interactive:
 *   node scripts/bootstrap-household.mjs \
 *     --household "My Family Revision" \
 *     --parent-name "Parent" \
 *     --parent-email "parent@example.com" \
 *     --parent-password "StrongPassword123!" \
 *     --student-name "Alex" \
 *     --student-username "alex" \
 *     --student-pin "1234"
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filename) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const raw = fs.readFileSync(fullPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[key] = next;
        i++;
      } else {
        args[key] = "true";
      }
    }
  }
  return args;
}

async function upsertAuthUser(admin, { email, password, displayName }) {
  const { data: listData, error: listError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listError) throw listError;

  const existing = (listData?.users ?? []).find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );

  if (existing) {
    const { data, error } = await admin.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (error) throw error;
    return { user: data.user, created: false };
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error) throw error;
  return { user: data.user, created: true };
}

async function main() {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
    console.error(
      "Copy .env.example to .env.local and fill in your Supabase project keys first."
    );
    process.exit(1);
  }

  const cli = parseArgs(process.argv);
  const rl = readline.createInterface({ input, output });

  const ask = async (flagKey, label, fallback = "") => {
    if (cli[flagKey]) return cli[flagKey].trim();
    const suffix = fallback ? ` [${fallback}]` : "";
    const answer = (await rl.question(`${label}${suffix}: `)).trim();
    return answer || fallback;
  };

  try {
    console.log("\n=== Keystage Household & Account Bootstrap ===\n");
    const householdName = await ask(
      "household",
      "Household name",
      "Keystage Revision Household"
    );
    const parentName = await ask("parent-name", "Parent display name", "Parent");
    const parentEmail = await ask("parent-email", "Parent login email");
    const parentPassword = await ask(
      "parent-password",
      "Parent login password (min 8 chars)"
    );
    const studentName = await ask("student-name", "Student display name", "Student");
    const rawUsername = await ask(
      "student-username",
      "Student short username (letters/numbers, used to sign in)"
    );
    const studentPin = await ask(
      "student-pin",
      "Student quick PIN (4–6 digits)"
    );

    const cleanUsername = rawUsername
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");

    if (!parentEmail || parentPassword.length < 8) {
      throw new Error("Parent email is required and password must be at least 8 characters.");
    }
    if (!cleanUsername || !/^\d{4,6}$/.test(studentPin)) {
      throw new Error("Student username is required and PIN must be 4–6 digits.");
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Reuse existing seeded household or create a new one
    const { data: existingHh, error: hhSelectErr } = await admin
      .from("households")
      .select("id, name")
      .order("created_at", { ascending: true })
      .limit(1);
    if (hhSelectErr) throw hhSelectErr;

    let householdId;
    if (existingHh && existingHh.length > 0) {
      householdId = existingHh[0].id;
      await admin
        .from("households")
        .update({ name: householdName })
        .eq("id", householdId);
      console.log(`✓ Reused seeded household (${householdId}) -> "${householdName}"`);
    } else {
      const { data: createdHh, error: hhInsertErr } = await admin
        .from("households")
        .insert({ name: householdName })
        .select("id")
        .single();
      if (hhInsertErr) throw hhInsertErr;
      householdId = createdHh.id;
      console.log(`✓ Created household (${householdId}) -> "${householdName}"`);
    }

    // 2. Create/update Parent user & profile
    const parentAuth = await upsertAuthUser(admin, {
      email: parentEmail,
      password: parentPassword,
      displayName: parentName,
    });
    const { error: parentProfileErr } = await admin.from("profiles").upsert(
      {
        id: parentAuth.user.id,
        household_id: householdId,
        role: "parent",
        display_name: parentName,
      },
      { onConflict: "id" }
    );
    if (parentProfileErr) throw parentProfileErr;
    console.log(
      `✓ ${parentAuth.created ? "Created" : "Updated"} Parent account: ${parentEmail}`
    );

    // 3. Create/update Student user (matches src/app/login/page.tsx convention!)
    const studentEmail = `${cleanUsername}@student.keystage.local`;
    const studentPassword = `pin-${studentPin}`;
    const studentAuth = await upsertAuthUser(admin, {
      email: studentEmail,
      password: studentPassword,
      displayName: studentName,
    });
    const { error: studentProfileErr } = await admin.from("profiles").upsert(
      {
        id: studentAuth.user.id,
        household_id: householdId,
        role: "student",
        display_name: studentName,
        linked_parent_id: parentAuth.user.id,
      },
      { onConflict: "id" }
    );
    if (studentProfileErr) throw studentProfileErr;

    const { error: settingsErr } = await admin.from("student_settings").upsert(
      {
        student_id: studentAuth.user.id,
        daily_time_budget_mins: 15,
        active_theme: "aurora",
        avatar_id: "owl",
        onboarding_completed: false,
      },
      { onConflict: "student_id" }
    );
    if (settingsErr) throw settingsErr;

    console.log(
      `✓ ${studentAuth.created ? "Created" : "Updated"} Student account: username "${cleanUsername}" (PIN login ready)`
    );
    console.log("\nAll set! Sign in at /login using:");
    console.log(`  • Parent tab  -> Email: ${parentEmail}`);
    console.log(`  • Student tab -> Username: ${cleanUsername} | PIN: ${studentPin}\n`);
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error("\nBootstrap failed:", err?.message ?? err);
  process.exit(1);
});
