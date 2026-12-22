import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

const code = ["Code.js", "Ai.js", "ChatGptAuth.js"]
  .map((f) => readFileSync(new URL(`../../apps-script/${f}`, import.meta.url), "utf8"))
  .join("\n");
let api: any;
let user: string;
let reply: () => object;
let calls: number;
let requests: { url: string; options: any }[];
let route: (url: string, options: any) => { code: number; text: string } | undefined;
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
  requests = [];
  route = () => undefined;
  user = "me@example.com";
  properties = props;
  api = runInNewContext(`${code}; ({ getEntries, saveEntry, deleteEntry, getInsights, setAiEnabled, saveApiKey, removeApiKey, processJobs, findPatterns_, validateAnalysis_, startChatGptLogin, completeChatGptLogin, disconnectChatGpt })`, {
    Session: {
      getActiveUser: () => ({ getEmail: () => user }),
      getEffectiveUser: () => ({ getEmail: () => "me@example.com" }),
      getScriptTimeZone: () => "UTC",
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => props.get(k) ?? null,
        deleteProperty: (k: string) => props.delete(k),
        setProperty: (k: string, v: string) => props.set(k, v),
      }),
    },
    SpreadsheetApp: { create: () => book, openById: () => book, flush: () => {} },
    Utilities: {
      formatDate: (d: Date) => d.toISOString().slice(0, 10),
      getUuid: () => randomUUID(),
      computeDigest: (_a: unknown, v: string) => [...createHash("sha256").update(v).digest()],
      base64EncodeWebSafe: (bytes: number[]) => Buffer.from(bytes).toString("base64url"),
      DigestAlgorithm: { SHA_256: 1 },
      Charset: { UTF_8: 1 },
    },
    ScriptApp: {
      getProjectTriggers: () => [],
      newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => {} }) }) }),
    },
    UrlFetchApp: {
      fetch: (url: string, options: any = {}) => {
        requests.push({ url, options });
        const routed = route(url, options);
        if (routed) return { getResponseCode: () => routed.code, getContentText: () => routed.text };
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
    expect(() => api.setAiEnabled(true)).toThrow("Connect ChatGPT or save an API key");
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

describe("Sign in with ChatGPT", () => {
  const json = (code: number, body: object) => ({ code, text: JSON.stringify(body) });
  const tokens = (extra = {}) => ({ access_token: "acc1", refresh_token: "ref1", expires_in: 3600, scope: "openid chatgpt.tokens.use.direct", ...extra });
  const stream = (...events: object[]) => ({ code: 200, text: events.map((e) => "data: " + JSON.stringify(e)).join("\n\n") });
  const done = (text: string) => ({ type: "response.completed", response: { output: [{ type: "message", content: [{ type: "output_text", text }] }] } });
  const ok = () => JSON.stringify({ emotions: ["joy"], themes: [], behaviors: [], sentiment: "positive", summary: "s", distress: false });
  const query = (url: string) => Object.fromEntries(new URLSearchParams(url.split("?")[1]));

  async function connect() {
    const q = query(api.startChatGptLogin());
    route = (url) => (url.endsWith("/oauth/token") ? json(200, tokens()) : undefined);
    api.completeChatGptLogin(`http://127.0.0.1:1455/auth/callback?code=abc&state=${q.state}&client_id=oaiapp_test`);
    return q;
  }

  it("registers on first sign-in, then reuses the issued client id", async () => {
    const first = query(api.startChatGptLogin());
    expect([first.client_id, first.agent_name_hint]).toEqual(["dynamic_agent_client", "Clearity"]);
    expect(first.ext_agent_host_id).toMatch(/^urn:uuid:/);
    await connect();
    expect(properties.get("CHATGPT_CLIENT_ID")).toBe("oaiapp_test");
    expect(requests.at(-1)!.options.payload.client_id).toBe("oaiapp_test");
    api.disconnectChatGpt();
    const again = query(api.startChatGptLogin());
    expect(again.client_id).toBe("oaiapp_test");
    expect(again.agent_name_hint).toBeUndefined();
  });
  it("refuses a callback without an issued client id or with a different one", () => {
    const q = query(api.startChatGptLogin());
    expect(() => api.completeChatGptLogin(`?code=abc&state=${q.state}`)).toThrow("did not issue a client id");
    expect(requests).toHaveLength(0);
    properties.set("CHATGPT_CLIENT_ID", "oaiapp_test");
    const r = query(api.startChatGptLogin());
    expect(() => api.completeChatGptLogin(`?code=abc&state=${r.state}&client_id=oaiapp_other`)).toThrow("different app");
  });
  it("builds a PKCE request", () => {
    const q = query(api.startChatGptLogin());
    const verifier = JSON.parse(properties.get("CHATGPT_PENDING")!).verifier;
    expect(q.code_challenge_method).toBe("S256");
    expect(q.code_challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
    expect(q.scope).toContain("chatgpt.tokens.use.direct");
    expect(q.redirect_uri).toBe("http://127.0.0.1:1455/auth/callback");
    expect(JSON.stringify(q)).not.toContain(verifier);
  });
  it("rejects a wrong state and a declined plan scope, and sends no code", () => {
    api.startChatGptLogin();
    expect(() => api.completeChatGptLogin("http://127.0.0.1:1455/auth/callback?code=abc&state=wrong")).toThrow("did not match");
    expect(requests).toHaveLength(0);
    const q = query(api.startChatGptLogin());
    route = () => json(200, tokens({ scope: "openid" }));
    expect(() => api.completeChatGptLogin(`?code=abc&state=${q.state}&client_id=oaiapp_test`)).toThrow("plan usage was not allowed");
    expect(properties.has("CHATGPT_AUTH")).toBe(false);
  });
  it("stores tokens server side and analyzes with the bearer token, store false", () => {
    api.saveEntry(entry);
    return connect().then(() => {
      expect(JSON.stringify(api.getInsights())).not.toContain("acc1");
      expect(api.getInsights().chatgpt.connected).toBe(true);
      route = (url) => {
        if (url.endsWith("/models")) return json(200, { models: [{ slug: "big", visibility: "list" }, { slug: "x-mini", visibility: "list" }] });
        if (url.endsWith("/responses")) return stream({ type: "response.output_text.delta", delta: "{" }, done(ok()));
      };
      api.setAiEnabled(true);
      api.processJobs();
      const call = requests.find((r) => r.url.endsWith("/responses"))!;
      const body = JSON.parse(call.options.payload);
      expect(call.options.headers.Authorization).toBe("Bearer acc1");
      expect([body.model, body.store, body.stream]).toEqual(["x-mini", false, true]);
      expect(api.getInsights().counts.completed).toBe(1);
    });
  });
  it("refreshes an expiring token and keeps the rotated refresh token", async () => {
    await connect();
    const auth = JSON.parse(properties.get("CHATGPT_AUTH")!);
    properties.set("CHATGPT_AUTH", JSON.stringify({ ...auth, expires: Date.now() + 1000 }));
    properties.set("OPENAI_MODEL", "m");
    api.saveEntry(entry);
    api.setAiEnabled(true);
    route = (url, o) => {
      if (url.endsWith("/oauth/token")) {
        expect(o.payload.grant_type).toBe("refresh_token");
        return json(200, { access_token: "acc2", refresh_token: "ref2", expires_in: 3600 });
      }
      return stream(done(ok()));
    };
    api.processJobs();
    expect(requests.at(-1)!.options.headers.Authorization).toBe("Bearer acc2");
    expect(JSON.parse(properties.get("CHATGPT_AUTH")!).refresh).toBe("ref2");
  });
  it("clears tokens when the refresh token is dead, keeps them on a server error", async () => {
    await connect();
    properties.set("OPENAI_MODEL", "m");
    const expire = () => properties.set("CHATGPT_AUTH", JSON.stringify({ ...JSON.parse(properties.get("CHATGPT_AUTH")!), expires: 0 }));
    api.saveEntry(entry);
    api.setAiEnabled(true);
    expire();
    route = () => json(503, {});
    api.processJobs();
    expect(properties.has("CHATGPT_AUTH")).toBe(true);
    expect(api.getInsights().counts.failed).toBe(0);
    route = () => json(400, { error: "invalid_grant" });
    api.processJobs();
    expect(properties.has("CHATGPT_AUTH")).toBe(false);
  });
  it("stops at the plan limit without using up attempts or switching to the API key", async () => {
    await connect();
    properties.set("OPENAI_MODEL", "m");
    properties.set("OPENAI_API_KEY", "key");
    api.saveEntry(entry);
    api.saveEntry({ ...entry, id: "a2" });
    api.setAiEnabled(true);
    route = () => json(429, { error: { code: "subscription_sharing_usage_limit_exceeded" } });
    api.processJobs();
    expect(requests.filter((r) => r.url.endsWith("/responses"))).toHaveLength(1);
    expect(requests.some((r) => r.url.includes("chat/completions"))).toBe(false);
    expect(api.getInsights().counts).toEqual({ completed: 0, pending: 2, failed: 0 });
  });
  it("disconnect forgets tokens and revokes the refresh token", async () => {
    await connect();
    route = (url) => (url.includes("openid-configuration") ? json(200, { revocation_endpoint: "https://auth.example/revoke" }) : { code: 200, text: "" });
    api.disconnectChatGpt();
    expect(properties.has("CHATGPT_AUTH")).toBe(false);
    expect(requests.at(-1)!.options.payload).toMatchObject({ token: "ref1", token_type_hint: "refresh_token" });
  });
});

describe("API key", () => {
  it("saves a valid key without returning it, and rejects junk and other users", () => {
    const result = api.saveApiKey("  sk-proj-abcdefghijklmnop1234  ");
    expect(properties.get("OPENAI_API_KEY")).toBe("sk-proj-abcdefghijklmnop1234");
    expect(result.hasKey).toBe(true);
    expect(JSON.stringify(result)).not.toContain("abcdefghijklmnop");
    expect(() => api.saveApiKey("hello")).toThrow("does not look like");
    expect(() => api.saveApiKey(42)).toThrow("does not look like");
    user = "other@example.com";
    expect(() => api.saveApiKey("sk-proj-abcdefghijklmnop1234")).toThrow("Access denied");
    expect(() => api.removeApiKey()).toThrow("Access denied");
  });
  it("turns AI off when the last key is removed", () => {
    api.saveApiKey("sk-proj-abcdefghijklmnop1234");
    api.setAiEnabled(true);
    const result = api.removeApiKey();
    expect([result.hasKey, result.enabled]).toEqual([false, false]);
  });
});
