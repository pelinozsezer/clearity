import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

const code = readFileSync(new URL("../../apps-script/Code.js", import.meta.url), "utf8");
let api: any;
let user: string;

beforeEach(() => {
  const data: unknown[][] = [];
  const props = new Map<string, string>();
  const literal = (v: unknown) => (typeof v === "string" ? v.replace(/^'/, "") : v);
  const sheet = {
    setName: () => sheet,
    getLastRow: () => data.length,
    deleteRow: (n: number) => data.splice(n - 1, 1),
    getRange: (r: number, _c: number, n: number) => ({
      getValues: () => data.slice(r - 1, r - 1 + n),
      setValues: (rows: unknown[][]) => rows.forEach((row, i) => (data[r - 1 + i] = row.map(literal))),
    }),
  };
  const book = { getId: () => "book", getSheets: () => [sheet], getSheetByName: () => sheet };
  user = "me@example.com";
  api = runInNewContext(`${code}; ({ getEntries, saveEntry, deleteEntry })`, {
    Session: {
      getActiveUser: () => ({ getEmail: () => user }),
      getEffectiveUser: () => ({ getEmail: () => "me@example.com" }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => props.get(k),
        setProperty: (k: string, v: string) => props.set(k, v),
      }),
    },
    SpreadsheetApp: { create: () => book, openById: () => book, flush: () => {} },
    LockService: {
      getScriptLock: () => ({ hasLock: () => false, waitLock: () => {}, releaseLock: () => {} }),
    },
  });
});

const entry = { id: "a1", title: "=1+1", content: "one\n\ntwo " + "x".repeat(29000), mood: 4 };

describe("Apps Script backend", () => {
  it("round-trips a long entry with paragraphs and formula-like text", () => {
    api.saveEntry(entry);
    const [saved] = api.getEntries();
    expect([saved.title, saved.content, saved.mood]).toEqual([entry.title, entry.content, 4]);
  });
  it("does not duplicate on retry, keeps the date, and deletes", () => {
    const first = api.saveEntry(entry);
    const second = api.saveEntry({ ...entry, mood: 2 });
    expect(api.getEntries()).toHaveLength(1);
    expect(second.date).toBe(first.date);
    api.deleteEntry("a1");
    expect(api.getEntries()).toHaveLength(0);
  });
  it("rejects bad input and other users", () => {
    expect(() => api.saveEntry({ ...entry, mood: 6 })).toThrow("Invalid mood");
    expect(() => api.saveEntry({ ...entry, content: " " })).toThrow();
    user = "other@example.com";
    expect(() => api.getEntries()).toThrow("Access denied");
    expect(() => api.saveEntry(entry)).toThrow("Access denied");
  });
});
