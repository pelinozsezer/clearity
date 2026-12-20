import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

const code = ["Code.js", "Ai.js"]
  .map((f) => readFileSync(new URL(`../../apps-script/${f}`, import.meta.url), "utf8"))
  .join("\n");
let api: any;
let user: string;
let reply: () => object;
let calls: number;
let properties: Map<string, string>;

beforeEach(() => {
  const props = new Map<string, string>();
  const literal = (v: unknown) => (typeof v === "string" ? v.replace(/^'/, "") : v);
  const sheets = new Map<string, any>();
  const insertSheet = (name: string) => {
    const data: unknown[][] = [];
    const sheet = {
      setName: (n: string) => (sheets.set(n, sheet), sheet),
      getParent: () => book,
      getLastRow: () => data.length,
      deleteRow: (n: number) => data.splice(n - 1, 1),
      getRange: (r: number, _c: number, n: number) => ({
        getValues: () => data.slice(r - 1, r - 1 + n),
        setValues: (rows: unknown[][]) => rows.forEach((row, i) => (data[r - 1 + i] = row.map(literal))),
      }),
    };
    sheets.set(name, sheet);
    return sheet;
  };
  const book: any = {
    getId: () => "book",
    getSheets: () => [insertSheet("Sheet1")],
    getSheetByName: (n: string) => sheets.get(n) ?? null,
    insertSheet,
  };
  reply = () => ({ emotions: ["anxiety"], themes: [], behaviors: [], sentiment: "negative", summary: "s", distress: false });
  calls = 0;
  user = "me@example.com";
  properties = props;
  api = runInNewContext(`${code}; ({ getEntries, saveEntry, deleteEntry, getInsights, setAiEnabled, processJobs, findPatterns_, validateAnalysis_ })`, {
    Session: {
      getActiveUser: () => ({ getEmail: () => user }),
      getEffectiveUser: () => ({ getEmail: () => "me@example.com" }),
      getScriptTimeZone: () => "UTC",
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => props.get(k),
        setProperty: (k: string, v: string) => props.set(k, v),
      }),
    },
    SpreadsheetApp: { create: () => book, openById: () => book, flush: () => {} },
    Utilities: { formatDate: (d: Date) => d.toISOString().slice(0, 10) },
    ScriptApp: {
      getProjectTriggers: () => [],
      newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => {} }) }) }),
    },
    UrlFetchApp: {
      fetch: () => {
        calls++;
        const content = JSON.stringify(reply());
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ choices: [{ message: { content } }] }) };
      },
    },
    console,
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

describe("AI analysis", () => {
  const enable = () => {
    properties.set("OPENAI_API_KEY", "test");
    api.setAiEnabled(true);
  };

  it("sends nothing while disabled and refuses to enable without a key", () => {
    api.saveEntry(entry);
    api.processJobs();
    expect(calls).toBe(0);
    expect(() => api.setAiEnabled(true)).toThrow("OPENAI_API_KEY");
  });
  it("analyzes once, again after an edit, and forgets deleted entries", () => {
    api.saveEntry(entry);
    enable();
    api.processJobs();
    api.processJobs();
    expect(calls).toBe(1);
    api.saveEntry({ ...entry, mood: 2 });
    expect(api.getInsights().counts.pending).toBe(1);
    api.processJobs();
    expect(calls).toBe(2);
    api.deleteEntry("a1");
    expect(api.getInsights().counts).toEqual({ completed: 0, pending: 0, failed: 0 });
  });
  it("stops after three failed attempts", () => {
    api.saveEntry(entry);
    enable();
    reply = () => ({});
    api.processJobs();
    expect(calls).toBe(3);
    expect(api.getInsights().counts.failed).toBe(1);
  });
  it("drops invented quotes and unknown labels", () => {
    const result = api.validateAnalysis_(
      {
        emotions: ["calm", "nope"],
        themes: [
          { label: "self_doubt", quote: "not in the entry" },
          { label: "toString", quote: "hello" },
          { label: "rest", quote: "hello" },
        ],
      },
      "hello there",
    );
    expect([...result.emotions]).toEqual(["calm"]);
    expect(result.themes.map((t: any) => t.label)).toEqual(["rest"]);
  });
  it("needs 3 entries on 2 days within 30 days, and hides concerns under distress", () => {
    const now = Date.parse("2026-05-20T12:00:00Z");
    const item = (id: string, day: string, distress = false) => ({
      id,
      date: `2026-${day}T10:00:00Z`,
      result: { themes: [{ label: "fear_of_judgment", quote: id }], distress },
    });
    const find = (...items: object[]) => api.findPatterns_(items, now, (d: string) => d.slice(0, 10));
    const three = [item("a", "05-03"), item("b", "05-07"), item("c", "05-09")];
    expect(find(...three)[0].evidence).toHaveLength(3);
    expect(find(...three.slice(0, 2))).toHaveLength(0);
    expect(find(item("a", "05-03"), item("b", "05-03"), item("c", "05-03"))).toHaveLength(0);
    expect(find(item("a", "03-01"), ...three.slice(1))).toHaveLength(0);
    expect(find(...three, item("d", "05-19", true))).toHaveLength(0);
  });
});
