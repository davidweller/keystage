import { describe, expect, it } from "vitest";
import { createDemoTopics } from "@/lib/demo-data";
import {
  CARTESIAN_MISSIONS,
  evaluateCartesianScan,
  evaluateOsGridScan,
  formatOsRef,
  OS_MISSIONS,
} from "./grid-hunt";

describe("Coordinate Battleships / Grid Hunt (Maths & Geography)", () => {
  it("maps every Cartesian and OS mission to a valid curriculum topic & consistent probe geometry", () => {
    const topics = createDemoTopics();
    const validSlugs = new Set(topics.map((t) => t.slug));

    for (const m of CARTESIAN_MISSIONS) {
      expect(validSlugs.has(m.topicSlug)).toBe(true);
      expect(m.probes.length).toBeGreaterThanOrEqual(3);
      if (m.lineEquation) {
        for (const p of m.probes) {
          expect(p.y).toBeCloseTo(m.lineEquation.m * p.x + m.lineEquation.c, 6);
        }
      }
    }

    for (const om of OS_MISSIONS) {
      expect(validSlugs.has(om.topicSlug)).toBe(true);
      expect(om.targets.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("evaluates Cartesian hits, Manhattan sonar proximity, and x/y swap hints", () => {
    const mission = CARTESIAN_MISSIONS[0]; // Probe Alpha at (3, -2)
    const found = new Set<string>();

    const hit = evaluateCartesianScan(3, -2, mission.probes, found);
    expect(hit.hit).toBe(true);
    expect(hit.probeId).toBe("p1");

    const hot = evaluateCartesianScan(3, -1, mission.probes, found);
    expect(hot.hit).toBe(false);
    expect(hot.heat).toBe("hot");
    expect(hot.distance).toBe(1);

    const swapped = evaluateCartesianScan(-2, 3, mission.probes, found);
    expect(swapped.hit).toBe(false);
    expect(swapped.message.toLowerCase()).toContain("swapped");
  });

  it("grades 4-figure and 6-figure OS grid references including ±1 tenth tolerance and swap feedback", () => {
    const os4 = OS_MISSIONS.find((m) => m.mode === "os_grid_4")!;
    const lighthouse = os4.targets[0]; // 945 647 -> 4-fig 9464, 6-fig 945647

    expect(formatOsRef(lighthouse, 4)).toBe("9464");
    expect(formatOsRef(lighthouse, 6)).toBe("945647");

    expect(evaluateOsGridScan("9464", lighthouse, "os_grid_4").hit).toBe(true);
    const swapped = evaluateOsGridScan("6494", lighthouse, "os_grid_4");
    expect(swapped.hit).toBe(false);
    expect(swapped.message).toContain("swapped Eastings and Northings");

    // 6-figure exact and ±1 tenth GCSE tolerance
    expect(evaluateOsGridScan("945647", lighthouse, "os_grid_6").hit).toBe(true);
    const withinOneTenth = evaluateOsGridScan("946646", lighthouse, "os_grid_6");
    expect(withinOneTenth.hit).toBe(true);
    expect(withinOneTenth.nearMiss).toBe(true);

    const tooFar = evaluateOsGridScan("941641", lighthouse, "os_grid_6");
    expect(tooFar.hit).toBe(false);
  });
});
