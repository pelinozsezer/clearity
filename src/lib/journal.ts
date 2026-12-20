// Single entry point for journal data. In memory for now; Apps Script replaces it later.
import { samples } from "./samples";

export type Entry = {
  id: string;
  title: string;
  content: string;
  mood: number;
  date: Date;
  sample: boolean;
};

export type Draft = Pick<Entry, "title" | "content" | "mood">;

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
    id: existing?.id ?? crypto.randomUUID(),
    title: draft.title.trim() || content.slice(0, 44),
    content,
    mood: draft.mood,
    date: existing?.date ?? new Date(),
    sample: false,
  };
}

export const newestFirst = (entries: Entry[]) =>
  [...entries].sort((a, b) => b.date.getTime() - a.date.getTime());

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
