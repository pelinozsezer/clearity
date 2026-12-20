import { type Entry, formatDate, moods } from "@/lib/journal";

type Props = { entries: Entry[]; onOpen: (e: Entry) => void; empty?: string };

export function EntryList({ entries, onOpen, empty = "No entries yet." }: Props) {
  if (!entries.length) return <div className="empty">{empty}</div>;
  return (
    <div>
      {entries.map((entry) => (
        <div
          key={entry.id}
          className="entry-row"
          role="button"
          tabIndex={0}
          onClick={() => onOpen(entry)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen(entry);
            }
          }}
        >
          <div className="mood-badge">{moods[entry.mood - 1].icon}</div>
          <div className="details">
            <h3>{entry.title}</h3>
            <p>{entry.content}</p>
          </div>
          <time>{formatDate(entry.date)}</time>
        </div>
      ))}
    </div>
  );
}
