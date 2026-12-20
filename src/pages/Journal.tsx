import { EntryList } from "@/components/EntryList";
import { type Entry, newestFirst } from "@/lib/journal";

type Props = { entries: Entry[]; onOpen: (e: Entry) => void; onNew: () => void };

export function Journal({ entries, onOpen, onNew }: Props) {
  return (
    <section>
      <div className="top">
        <div>
          <div className="eyebrow">Your private space</div>
          <h1>Journal history</h1>
          <p className="sub">Revisit your past thoughts and feelings.</p>
        </div>
        <button className="button" onClick={onNew}>＋ New entry</button>
      </div>
      <article className="card">
        <div className="head">
          <h2>All entries</h2>
          <span className="pill">{entries.length} entries</span>
        </div>
        <EntryList entries={newestFirst(entries)} onOpen={onOpen} />
      </article>
    </section>
  );
}
