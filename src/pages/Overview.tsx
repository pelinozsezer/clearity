import { useState } from "react";
import { EntryList } from "@/components/EntryList";
import { MoodChart } from "@/components/MoodChart";
import { averageMood, type Entry, formatDate, type Insights, isRemote, newestFirst } from "@/lib/journal";
import { samples } from "@/lib/samples";

const sampleEmotions = [
  ["Calm", 33, "#87b172"],
  ["Anxiety", 29, "#d4a985"],
  ["Hopeful", 22, "#8d9fc9"],
  ["Frustration", 16, "#b3a4c6"],
] as const;

const patterns = [
  {
    title: "Pressure to perform",
    text: "Work-related entries sometimes mention fear of being judged.",
    sources: [1, 3, 5],
  },
  {
    title: "Feeling restored outdoors",
    text: "Walks and time outside often appear alongside a calmer mood.",
    sources: [0, 2, 4],
  },
];

type Props = {
  entries: Entry[];
  onOpen: (e: Entry) => void;
  onNew: () => void;
  onJournal: () => void;
  onEvidence: (title: string, body: string, meta?: string) => void;
  insights?: Insights;
  onNotify: (message: string) => void;
};

export function Overview({ entries, onOpen, onNew, onJournal, onEvidence, onNotify, insights }: Props) {
  const [hidden, setHidden] = useState(false);
  const recent = newestFirst(entries);
  const average = averageMood(entries);
  const demo = !isRemote();
  const colors = ["#8db37a", "#d4a985", "#8d9fc9", "#b3a4c6"];
  const emotions = demo
    ? sampleEmotions
    : (insights?.emotions ?? []).map(
        (e, i) => [e.name[0].toUpperCase() + e.name.slice(1), e.share, colors[i % colors.length]] as const,
      );
  return (
    <section>
      <div className="top">
        <div>
          <div className="eyebrow">Your private space</div>
          <h1>Welcome to your journal</h1>
          <p className="sub">Take a moment to notice how you've been feeling.</p>
        </div>
        <button className="button" onClick={onNew}>＋ New entry</button>
      </div>
      <div className="cards">
        <article className="card">
          <div className="metric-head">Journal entries <span>▤</span></div>
          <div className="metric">{entries.length}</div>
          <div className="small">All recorded entries</div>
        </article>
        <article className="card">
          <div className="metric-head">Average mood <span>☼</span></div>
          <div className="metric">{average?.toFixed(1) ?? "—"} <span>/ 5</span></div>
          <div className="small">Based on self-reported scores</div>
        </article>
        <article className="card">
          <div className="metric-head">Recurring patterns <span>◎</span></div>
          <div className="metric">{demo ? patterns.length : (insights?.patterns.length ?? "—")}</div>
          <div className="small">
            {demo ? "Illustrative AI observations" : insights?.enabled ? "Seen in the last 30 days" : "AI analysis is off"}
          </div>
        </article>
      </div>
      <div className="grid">
        <article className="card">
          <div className="head">
            <h2>Mood over time</h2>
            <span className="pill">Last 7 entries</span>
          </div>
          <div className="small">Your self-reported mood score</div>
          <MoodChart entries={recent.slice(0, 7).reverse()} />
          <div className="legend"><span className="dot" /> Mood score</div>
        </article>
        {emotions.length > 0 && (
        <article className="card">
          <div className="head">
            <h2>Emotion breakdown</h2>
            <span className="pill">{demo ? "Sample AI" : "AI labels"}</span>
          </div>
          <div className="small">{demo ? "Detected emotion labels · Example data" : "Share of analyzed entries mentioning each"}</div>
          {emotions.map(([name, pct, color]) => (
            <div className="emotion-row" key={name}>
              <div className="emotion-label"><span>{name}</span><span>{pct}%</span></div>
              <div className="bar"><span style={{ width: `${pct}%`, background: color }} /></div>
            </div>
          ))}
        </article>
        )}
      </div>
      {insights?.support && (
        <p className="notice">
          Some recent writing sounds heavy. You don't have to carry it alone: consider talking to
          someone you trust or a mental health professional. If you are in immediate danger, contact
          local emergency services.
        </p>
      )}
      {!demo && insights && (insights.enabled || insights.counts.completed > 0) && (
        <div className="grid">
          <article className="card">
            <div className="head">
              <h2>Recurring patterns</h2>
              <span className="pill">AI observations</span>
            </div>
            {!insights.patterns.length && (
              <div className="empty">
                No pattern yet. A theme must appear in 3 entries on at least 2 days within 30 days.
              </div>
            )}
            <div className="patterns">
              {insights.patterns.map((p) => (
                <div className="pattern" key={p.theme}>
                  <h3>{p.name}</h3>
                  <p className="small">{p.observation}</p>
                  <span className="pill">{p.evidence.length} entries</span>{" "}
                  {p.evidence.map((source) => {
                    const entry = entries.find((e) => e.id === source.id);
                    return (
                      entry && (
                        <button
                          key={source.id}
                          className="text-button"
                          style={{ marginRight: 12 }}
                          onClick={() => onOpen(entry)}
                          title={source.quote}
                        >
                          {formatDate(entry.date)}: “{source.quote.slice(0, 40)}”
                        </button>
                      )
                    );
                  })}
                </div>
              ))}
            </div>
          </article>
        </div>
      )}
      {demo && (
      <div className="grid">
        <article className="card">
          <div className="head">
            <h2>Recurring patterns</h2>
            <span className="pill">Sample insights</span>
          </div>
          <div className="patterns">
            {patterns.map((p) => (
              <div className="pattern" key={p.title}>
                <h3>{p.title}</h3>
                <p className="small">{p.text}</p>
                <span className="pill">{p.sources.length} entries</span>{" "}
                <button
                  className="text-button"
                  onClick={() => onEvidence(p.title, p.sources.map((i) => samples[i][1]).join("\n\n"))}
                >
                  View evidence
                </button>
              </div>
            ))}
          </div>
        </article>
        {!hidden && (
          <article className="card insight">
            <div className="head">
              <h2>Reflection</h2>
              <span className="pill">Example</span>
            </div>
            <p>
              Some of your work-related notes mention self-doubt, while entries about taking a
              walk describe feeling calmer.
            </p>
            <p className="small">
              This is an observation from sample entries, not a diagnosis. Does it resonate with you?
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="button secondary" onClick={() => onNotify("Thanks — feedback noted for this demo.")}>
                Helpful
              </button>
              <button
                className="button secondary"
                onClick={() => {
                  setHidden(true);
                  onNotify("Reflection hidden");
                }}
              >
                Not for me
              </button>
            </div>
          </article>
        )}
      </div>
      )}
      <article className="card">
        <div className="head">
          <h2>Recent entries</h2>
          <button className="text-button" onClick={onJournal}>View journal</button>
        </div>
        <EntryList entries={recent.slice(0, 3)} onOpen={onOpen} />
      </article>
    </section>
  );
}
