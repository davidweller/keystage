import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkAiAvailability } from "@/lib/ai/claude-client";
import { KeystageApp } from "@/components/KeystageApp";

export default function HomePage() {
  const supabaseConfigured = isSupabaseConfigured();
  const aiConfigured = checkAiAvailability({}).available;
  return (
    <KeystageApp
      supabaseConfigured={supabaseConfigured}
      aiConfigured={aiConfigured}
    />
  );
}
