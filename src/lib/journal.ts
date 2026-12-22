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
  chatgpt: { configured: boolean; connected: boolean };
  counts: { completed: number; pending: number; failed: number };
  emotions: { name: string; share: number }[];
  patterns: Pattern[];
  support: boolean;
};

export const loadInsights = () => call<Insights>("getInsights");
export const setAiEnabled = (enabled: boolean) => call<Insights>("setAiEnabled", enabled);
export const startChatGptLogin = () => call<string>("startChatGptLogin");
export const completeChatGptLogin = (callbackUrl: string) => call<Insights>("completeChatGptLogin", callbackUrl);
export const disconnectChatGpt = () => call<Insights>("disconnectChatGpt");
export const retryFailed = () => call<Insights>("retryFailed");
export const analyzeNow = () => call("processJobs");

export const loadEmail = () => call<string>("getEmail");
