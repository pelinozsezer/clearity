// Single entry point for journal data: Apps Script when deployed, memory in local development.
import { samples } from "./samples";

export type Entry = {
  id: string;
  title: string;
  content: string;
  mood: number;
  date: Date;
  sample: boolean;
};

export type Draft = Pick<Entry, "title" | "content" | "mood"> & { id?: string };

export const MAX_LENGTH = 30000;

export const sampleEntries = (now = Date.now()): Entry[] =>
  samples.map(([title, content, mood], i) => ({
    id: `sample-${i + 1}`,
    title,
    content,
    mood,
    date: new Date(now - (samples.length - 1 - i) * 86400000),
    sample: true,
  }));

/** Creates a new entry, or replaces `existing` while keeping its id and date. */
export function toEntry(draft: Draft, existing?: Entry): Entry {
  const content = draft.content.trim();
  if (!content) throw new Error("Please write something before saving.");
  return {
    id: existing?.id ?? draft.id ?? crypto.randomUUID(),
    title: draft.title.trim() || content.slice(0, 44),
    content,
    mood: draft.mood,
    date: existing?.date ?? new Date(),
    sample: false,
  };
}

export const newestFirst = (entries: Entry[]) =>
  [...entries].sort((a, b) => b.date.getTime() - a.date.getTime());

export type Filters = { query: string; mood: number; from: string; to: string };

export const noFilters: Filters = { query: "", mood: 0, from: "", to: "" };

/** Local calendar day as YYYY-MM-DD, the format of <input type="date">. */
export const localDay = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");

/** Every word of the query must appear in the title or content. Empty filters match all. */
export function filterEntries(entries: Entry[], { query, mood, from, to }: Filters) {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((e) => {
    const text = `${e.title}\n${e.content}`.toLocaleLowerCase();
    const day = localDay(e.date);
    return (
      words.every((w) => text.includes(w)) &&
      (!mood || e.mood === mood) &&
      (!from || day >= from) &&
      (!to || day <= to)
    );
  });
}

export const averageMood = (entries: Entry[]) =>
  entries.length
    ? entries.reduce((sum, e) => sum + e.mood, 0) / entries.length
    : null;

export const wordCount = (text: string) =>
  text.trim() ? text.trim().split(/\s+/).length : 0;

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);

export const moods = [
  { icon: "☹", label: "Very low" },
  { icon: "◔", label: "Low" },
  { icon: "😐", label: "Neutral" },
  { icon: "🙂", label: "Good" },
  { icon: "☀", label: "Great" },
];

type ServerEntry = Omit<Entry, "date" | "sample"> & { date: string };

const script = () => (globalThis as { google?: { script?: { run: any } } }).google?.script;

export const isRemote = () => Boolean(script());

function call<T>(name: string, ...args: unknown[]): Promise<T> {
  return new Promise((resolve, reject) => {
    script()!.run.withSuccessHandler(resolve).withFailureHandler(reject)[name](...args);
  });
}

const fromServer = (e: ServerEntry): Entry => ({ ...e, date: new Date(e.date), sample: false });

export async function loadEntries(): Promise<Entry[]> {
  if (!isRemote()) return sampleEntries();
  return (await call<ServerEntry[]>("getEntries")).map(fromServer);
}

export async function persistEntry(entry: Entry): Promise<Entry> {
  if (!isRemote()) return entry;
  const { id, title, content, mood } = entry;
  return fromServer(await call<ServerEntry>("saveEntry", { id, title, content, mood }));
}

export async function destroyEntry(id: string): Promise<void> {
  if (isRemote()) await call("deleteEntry", id);
}

export type Pattern = {
  theme: string;
  name: string;
  category: "concern" | "positive";
  observation: string;
  evidence: { id: string; date: string; quote: string }[];
};

export type Insights = {
  enabled: boolean;
  hasKey: boolean;
  chatgpt: { connected: boolean };
  counts: { completed: number; pending: number; failed: number };
  emotions: { name: string; share: number }[];
  patterns: Pattern[];
  support: boolean;
};

// Local development has no Apps Script. These keep Settings usable with a pretend connection.
let local: Insights = {
  enabled: false,
  hasKey: false,
  chatgpt: { connected: false },
  counts: { completed: 0, pending: 0, failed: 0 },
  emotions: [],
  patterns: [],
  support: false,
};
const update = (change: Partial<Insights>) => (local = { ...local, ...change });

export const loadInsights = async () => (isRemote() ? call<Insights>("getInsights") : local);
export const setAiEnabled = async (enabled: boolean) => {
  if (isRemote()) return call<Insights>("setAiEnabled", enabled);
  if (enabled && !local.hasKey && !local.chatgpt.connected) throw new Error("Connect ChatGPT or save an API key first.");
  return update({ enabled });
};
export const startChatGptLogin = async () => (isRemote() ? call<string>("startChatGptLogin") : "about:blank");
export const completeChatGptLogin = async (callbackUrl: string) => {
  if (isRemote()) return call<Insights>("completeChatGptLogin", callbackUrl);
  if (!callbackUrl.includes("code=")) throw new Error("No sign-in code found in that address.");
  return update({ chatgpt: { connected: true } });
};
export const disconnectChatGpt = async () =>
  isRemote() ? call<Insights>("disconnectChatGpt") : update({ chatgpt: { connected: false } });
export const saveApiKey = async (key: string) => {
  if (isRemote()) return call<Insights>("saveApiKey", key);
  if (!/^sk-[\w-]{16,300}$/.test(key.trim())) throw new Error("That does not look like an OpenAI API key.");
  return update({ hasKey: true });
};
export const removeApiKey = async () =>
  isRemote() ? call<Insights>("removeApiKey") : update({ hasKey: false, enabled: local.chatgpt.connected && local.enabled });
export const retryFailed = async () => (isRemote() ? call<Insights>("retryFailed") : local);
export const analyzeNow = async () => (isRemote() ? call("processJobs") : undefined);

export const loadEmail = () => call<string>("getEmail");
