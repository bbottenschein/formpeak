import { describe, expect, it } from "vitest";
import { sectionFor, subSectionFor } from "./sections";

describe("Bereiche", () => {
  it("ordnet Pfade dem richtigen Tab zu", () => {
    expect(sectionFor("/")?.key).toBe("today");
    expect(sectionFor("/checkin")?.key).toBe("today");
    expect(sectionFor("/sessions/abc/train")?.key).toBe("plan");
    expect(sectionFor("/goals/measure/sprint10")?.key).toBe("progress");
    expect(sectionFor("/report")?.key).toBe("progress");
    expect(sectionFor("/coach/patterns")?.key).toBe("coach");
    expect(sectionFor("/sources")?.key).toBe("coach");
    expect(sectionFor("/settings")).toBeNull();
    expect(sectionFor("/scores")).toBeNull();
  });

  it("Unterbereich nur auf Übersichtsseiten, spezifischster gewinnt", () => {
    expect(subSectionFor("/")?.sub.key).toBe("day");
    expect(subSectionFor("/coach")?.sub.key).toBe("chat");
    expect(subSectionFor("/coach/patterns")?.sub.key).toBe("patterns");
    expect(subSectionFor("/report")?.sub.key).toBe("reports");
    expect(subSectionFor("/checkin")).toBeNull();
    expect(subSectionFor("/goals/edit")).toBeNull();
  });
});
