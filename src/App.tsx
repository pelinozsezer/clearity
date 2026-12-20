import { useCallback, useEffect, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { Sidebar } from "@/components/Sidebar";
import {
  destroyEntry,
  type Draft,
  type Entry,
  formatDate,
  loadEntries,
  persistEntry,
  toEntry,
} from "@/lib/journal";
import { EntryForm } from "@/pages/EntryForm";
import { Journal } from "@/pages/Journal";
import { Overview } from "@/pages/Overview";

export type Page = "dashboard" | "journal" | "new";
type Modal = { entry: Entry } | { title: string; body: string } | null;

export default function App() {
  const [entries, setEntries] = useState<Entry[]>();
  const [page, setPage] = useState<Page>("dashboard");
  const [editing, setEditing] = useState<Entry>();
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<{ text: string }>();
  const closeModal = useCallback(() => setModal(null), []);

  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    loadEntries().then(setEntries, (error: Error) => setLoadError(error.message));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = (text: string) => setToast({ text });

  function go(next: Page, entry?: Entry) {
    setEditing(entry);
    setPage(next);
    window.scrollTo(0, 0);
  }

  async function save(draft: Draft) {
    try {
      const saved = await persistEntry(toEntry(draft, editing));
      setEntries((all = []) =>
        all.some((e) => e.id === saved.id)
          ? all.map((e) => (e.id === saved.id ? saved : e))
          : [...all, saved],
      );
      go("dashboard");
      notify("Journal entry saved");
    } catch (error) {
      // Stay on the form so the draft is not lost.
      notify((error as Error).message);
    }
  }

  async function remove(entry: Entry) {
    if (!confirm("Delete this entry?")) return;
    try {
      await destroyEntry(entry.id);
    } catch (error) {
      notify((error as Error).message);
      return;
    }
    setEntries((all = []) => all.filter((e) => e.id !== entry.id));
    // Drop a pending edit of the deleted entry.
    if (editing?.id === entry.id) go("journal");
    closeModal();
    notify("Entry deleted");
  }

  const open = (entry: Entry) => setModal({ entry });

  if (!entries) {
    return <p className="main">{loadError ? `Could not load your journal: ${loadError}` : "Loading…"}</p>;
  }

  return (
    <div className="app">
      <Sidebar page={page} onSelect={go} />
      <main className="main">
        {page === "dashboard" && (
          <Overview
            entries={entries}
            onOpen={open}
            onNew={() => go("new")}
            onJournal={() => go("journal")}
            onEvidence={(title, body) => setModal({ title, body })}
            onNotify={notify}
          />
        )}
        {page === "journal" && <Journal entries={entries} onOpen={open} onNew={() => go("new")} />}
        {page === "new" && (
          <EntryForm
            key={editing?.id ?? "new"}
            entry={editing}
            onSave={save}
            onCancel={() => go("dashboard")}
          />
        )}
      </main>
      {modal && "entry" in modal && (
        <Dialog
          title={modal.entry.title}
          meta={`${formatDate(modal.entry.date)} · Mood: ${modal.entry.mood}/5${modal.entry.sample ? " · Sample entry" : ""}`}
          body={modal.entry.content}
          onClose={closeModal}
          actions={
            <>
              <button
                className="button secondary"
                onClick={() => {
                  go("new", modal.entry);
                  closeModal();
                }}
              >
                Edit entry
              </button>
              <button className="button secondary" onClick={() => remove(modal.entry)}>
                Delete entry
              </button>
            </>
          }
        />
      )}
      {modal && !("entry" in modal) && (
        <Dialog
          title={modal.title}
          meta="Illustrative evidence · 3 sample entries"
          body={modal.body}
          onClose={closeModal}
        />
      )}
      {toast && <div className="toast" role="status">{toast.text}</div>}
    </div>
  );
}
