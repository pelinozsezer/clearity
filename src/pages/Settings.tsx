import { useState } from "react";
import {
  analyzeNow,
  completeChatGptLogin,
  disconnectChatGpt,
  type Insights,
  loadInsights,
  retryFailed,
  setAiEnabled,
  startChatGptLogin,
} from "@/lib/journal";

type Props = {
  insights?: Insights;
  onChange: (i: Insights) => void;
  onNotify: (message: string) => void;
};

export function Settings({ insights, onChange, onNotify }: Props) {
  const [busy, setBusy] = useState(false);
  const [loginUrl, setLoginUrl] = useState("");
  const [pasted, setPasted] = useState("");

  async function run(work: () => Promise<Insights>) {
    setBusy(true);
    try {
      onChange(await work());
    } catch (error) {
      onNotify((error as Error).message);
    }
    setBusy(false);
  }

  const provider = insights?.chatgpt.connected ? "ChatGPT plan" : insights?.hasKey ? "API key" : "Not connected";

  return (
    <section>
      <div className="top">
        <div>
          <div className="eyebrow">Your private space</div>
          <h1>Settings</h1>
          <p className="sub">Choose whether AI reads your entries, and how it connects to OpenAI.</p>
        </div>
      </div>

      <article className="card form">
        <h2>AI analysis</h2>
        <p className="notice">
          When enabled, the text of your entries, including past ones, is sent to OpenAI to label
          emotions and recurring themes. Results are observations, not a diagnosis. Turning it off
          stops further sending and keeps existing results.
        </p>
        {!insights ? (
          <p className="small">Available in the deployed app.</p>
        ) : (
          <>
            <p className="small">
              {insights.counts.completed} analyzed · {insights.counts.pending} waiting ·{" "}
              {insights.counts.failed} failed · Using: {provider}
            </p>
            <div className="actions">
              {insights.counts.failed > 0 && (
                <button className="button secondary" disabled={busy} onClick={() => run(retryFailed)}>
                  Retry failed
                </button>
              )}
              {insights.enabled && (
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run(async () => (await analyzeNow(), loadInsights()))}
                >
                  {busy ? "Working…" : "Analyze now"}
                </button>
              )}
              <button
                className="button"
                disabled={busy}
                onClick={() => run(() => setAiEnabled(!insights.enabled))}
              >
                {insights.enabled ? "Turn AI off" : "Turn AI on"}
              </button>
            </div>
          </>
        )}
      </article>

      <article className="card form">
        <h2>Connection to OpenAI</h2>
        <p className="notice">
          Sign in with ChatGPT to use your plan's allowance instead of billed API credits. If a plan
          limit is reached, analysis pauses and resumes later. It never switches to an API key on
          its own.
        </p>
        {!insights ? (
          <p className="small">Available in the deployed app.</p>
        ) : !insights.chatgpt.configured ? (
          <p className="small">
            To sign in with ChatGPT, add OPENAI_CLIENT_ID under Apps Script Project Settings → Script
            Properties. {!insights.hasKey && "Or add OPENAI_API_KEY to use an API key."}
          </p>
        ) : insights.chatgpt.connected ? (
          <>
            <p className="small">Connected. Requests count toward your ChatGPT plan usage limit.</p>
            <div className="actions">
              <button className="button secondary" disabled={busy} onClick={() => run(disconnectChatGpt)}>
                Disconnect ChatGPT
              </button>
            </div>
          </>
        ) : !loginUrl ? (
          <>
            {insights.hasKey && <p className="small">Currently using your API key.</p>}
            <div className="actions">
              <button
                className="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    setLoginUrl(await startChatGptLogin());
                  } catch (error) {
                    onNotify((error as Error).message);
                  }
                }}
              >
                Connect ChatGPT
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="small">
              1.{" "}
              <a href={loginUrl} target="_blank" rel="noopener noreferrer">
                Sign in with ChatGPT
              </a>{" "}
              and approve plan usage. 2. The next page will fail to load. That is expected: copy its
              full address and paste it here.
            </p>
            <input
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder="http://127.0.0.1:1455/auth/callback?code=…"
              aria-label="Address copied after signing in"
              autoComplete="off"
            />
            <div className="actions">
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => {
                  setLoginUrl("");
                  setPasted("");
                }}
              >
                Cancel
              </button>
              <button
                className="button"
                disabled={busy || !pasted.trim()}
                onClick={() =>
                  run(async () => {
                    try {
                      return await completeChatGptLogin(pasted.trim());
                    } finally {
                      setLoginUrl(""); // each sign-in link works once
                      setPasted("");
                    }
                  })
                }
              >
                Finish connecting
              </button>
            </div>
          </>
        )}
      </article>
    </section>
  );
}
