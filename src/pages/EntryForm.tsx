import { type FormEvent, useEffect, useState } from "react";
import { type Draft, type Entry, isRemote, MAX_LENGTH, moods, wordCount } from "@/lib/journal";

type Props = {
  entry?: Entry;
  onSave: (d: Draft) => Promise<void>; onCancel: () => void;
  onDirty: (dirty: boolean) => void;
};

export function EntryForm({ entry, onSave, onCancel, onDirty }: Props) {
  const [title, setTitle] = useState(entry?.title ?? "");
  const [content, setContent] = useState(entry?.content ?? "");
  const [mood, setMood] = useState(entry?.mood ?? 3);

  // One id per draft, so retrying a failed save cannot create a duplicate.
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const [saving, setSaving] = useState(false);

  const dirty =
    title !== (entry?.title ?? "") ||
    content !== (entry?.content ?? "") ||
    mood !== (entry?.mood ?? 3);
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    // Ask before closing or reloading the tab with unsaved writing.
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, onDirty]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave({ id, title, content, mood });
    setSaving(false);
  }

  return (
    <section>
      <div className="top">
        <div>
          <div className="eyebrow">Journal</div>
          <h1>{entry ? "Edit journal entry" : "New journal entry"}</h1>
          <p className="sub">Make space for everything on your mind. Write as much as you need.</p>
        </div>
        <button className="button secondary" onClick={onCancel}>Cancel</button>
      </div>
      <form className="card form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="entry-title">Title <span className="small">(optional)</span></label>
          <input
            id="entry-title"
            maxLength={100}
            placeholder="What is on your mind?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="field">
          <span className="label">How are you feeling today?</span>
          <div className="moods">
            {moods.map((m, i) => (
              <button
                key={m.label}
                type="button"
                className={mood === i + 1 ? "mood selected" : "mood"}
                aria-pressed={mood === i + 1}
                onClick={() => setMood(i + 1)}
              >
                <strong>{m.icon}</strong>
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="entry-text">Your thoughts</label>
          <textarea
            id="entry-text"
            maxLength={MAX_LENGTH}
            required
            placeholder="Start wherever you like. What happened, what did you notice, and what stayed with you?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <div className="small" style={{ textAlign: "right", marginTop: 5 }}>
            {wordCount(content)} words · {content.length.toLocaleString("en")} /{" "}
            {MAX_LENGTH.toLocaleString("en")} characters
          </div>
        </div>
        <p className="notice">
          {isRemote()
            ? "Entries are saved to your private Google Sheet. If AI analysis is on in Settings, their text is also sent to OpenAI."
            : "This prototype keeps entries only in this open page. AI analysis is simulated, and new entries are not sent to an external service."}
        </p>
        <div className="actions">
          <button type="button" className="button secondary" onClick={onCancel}>Discard</button>
          <button type="submit" className="button" disabled={saving}>
            {saving ? "Saving…" : "Save entry"}
          </button>
        </div>
      </form>
    </section>
  );
}
