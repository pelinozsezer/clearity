import { describe, expect, it } from "vitest";
import { averageMood, filterEntries, noFilters, newestFirst, sampleEntries, toEntry, wordCount } from "./journal";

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

describe("filterEntries", () => {
  const at = (id: string, day: number, mood: number, content: string) => ({
    id, title: "Note", content, mood, date: new Date(2026, 4, day, 23, 30), sample: false,
  });
  const all = [at("a", 3, 2, "Meeting at work"), at("b", 7, 4, "Walk in the PARK")];
  const ids = (f: Partial<typeof noFilters>) =>
    filterEntries(all, { ...noFilters, ...f }).map((e) => e.id);

  it("matches all words, ignoring case", () => {
    expect(ids({})).toEqual(["a", "b"]);
    expect(ids({ query: " park walk " })).toEqual(["b"]);
    expect(ids({ query: "park meeting" })).toEqual([]);
  });
  it("filters by mood and by inclusive local dates", () => {
    expect(ids({ mood: 2 })).toEqual(["a"]);
    expect(ids({ from: "2026-05-07", to: "2026-05-07" })).toEqual(["b"]);
    expect(ids({ to: "2026-05-03" })).toEqual(["a"]);
  });
});
