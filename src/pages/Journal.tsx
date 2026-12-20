import { useState } from "react";
import { EntryList } from "@/components/EntryList";
import { type Entry, filterEntries, moods, newestFirst, noFilters } from "@/lib/journal";

type Props = { entries: Entry[]; onOpen: (e: Entry) => void; onNew: () => void };

export function Journal({ entries, onOpen, onNew }: Props) {
  const [filters, setFilters] = useState(noFilters);
  const found = filterEntries(entries, filters);
  const filtered = Object.values(filters).some(Boolean);
  const set = (change: Partial<typeof noFilters>) => setFilters((f) => ({ ...f, ...change }));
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
          <span className="pill">
            {filtered ? `${found.length} of ${entries.length}` : entries.length} entries
          </span>
        </div>
        <div className="filters">
          <label>
            Search
            <input
              type="search"
              placeholder="Words in title or text"
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
            />
          </label>
          <label>
            Mood
            <select value={filters.mood} onChange={(e) => set({ mood: Number(e.target.value) })}>
              <option value={0}>All moods</option>
              {moods.map((m, i) => (
                <option key={m.label} value={i + 1}>{m.label}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label>
            To
            <input type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
          </label>
          {filtered && (
            <button className="text-button" onClick={() => setFilters(noFilters)}>Clear filters</button>
          )}
        </div>
        <EntryList
          entries={newestFirst(found)}
          onOpen={onOpen}
          empty={filtered ? "No entries match these filters." : undefined}
        />
      </article>
    </section>
  );
}
