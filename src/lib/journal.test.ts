import { describe, expect, it } from "vitest";
import { averageMood, newestFirst, sampleEntries, toEntry, wordCount } from "./journal";

describe("toEntry", () => {
  it("rejects blank content", () => {
    expect(() => toEntry({ title: "x", content: "  \n ", mood: 3 })).toThrow();
  });
  it("keeps paragraph breaks and falls back to a title", () => {
    const entry = toEntry({ title: " ", content: " one\n\ntwo ", mood: 4 });
    expect(entry.content).toBe("one\n\ntwo");
    expect(entry.title).toBe("one\n\ntwo");
  });
  it("keeps id and date on edit", () => {
    const [old] = sampleEntries();
    const next = toEntry({ title: "t", content: "c", mood: 1 }, old);
    expect([next.id, next.date]).toEqual([old.id, old.date]);
  });
});

describe("stats", () => {
  it("averages mood and handles no entries", () => {
    expect(averageMood([])).toBeNull();
    expect(averageMood(sampleEntries())).toBeCloseTo(24 / 7);
  });
  it("sorts newest first and counts words", () => {
    expect(newestFirst(sampleEntries())[0].id).toBe("sample-7");
    expect(wordCount(" a  b\nc ")).toBe(3);
    expect(wordCount("")).toBe(0);
  });
});
