import { type Entry, formatDate, isRemote, newestFirst } from "@/lib/journal";

export function Profile({ email, entries }: { email: string; entries: Entry[] }) {
  const first = newestFirst(entries).at(-1);
  return (
    <section>
      <div className="top">
        <div>
          <div className="eyebrow">Your private space</div>
          <h1>Profile</h1>
          <p className="sub">The account this journal belongs to.</p>
        </div>
      </div>
      <article className="card form profile">
        <span className="label">Account</span>
        <p>{isRemote() ? email || "Loading…" : "Local demo · sample data"}</p>
        <span className="label">Journal</span>
        <p>
          {entries.length} entries{first && ` · first on ${formatDate(first.date)}`}
        </p>
        <p className="small">
          Entries are stored in a private Google Sheet. Only this Google account can open the app.
        </p>
      </article>
    </section>
  );
}
