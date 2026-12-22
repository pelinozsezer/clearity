import { useState } from "react";
import {
  analyzeNow,
  completeChatGptLogin,
  disconnectChatGpt,
  type Insights,
  isRemote,
  loadInsights,
  removeApiKey,
  retryFailed,
  saveApiKey,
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
  const [apiKey, setApiKey] = useState("");
  const [needSource, setNeedSource] = useState(false);
  const [picked, setPicked] = useState<"chatgpt" | "key">();

  async function run(work: () => Promise<Insights>) {
    setBusy(true);
    try {
      onChange(await work());
    } catch (error) {
      onNotify((error as Error).message);
    }
    setBusy(false);
  }

  const billing = insights?.chatgpt.connected
    ? "ChatGPT plan allowance"
    : insights?.hasKey
      ? "OpenAI API account"
      : "none yet";

  // Until the owner picks one, show the connection that is in use.
  const type = picked ?? (insights && !insights.chatgpt.connected && insights.hasKey ? "key" : "chatgpt");

  return (
    <section>
      <div className="top">
        <div>
          <div className="eyebrow">Your private space</div>
          <h1>Settings</h1>
          <p className="sub">Choose whether AI reads your entries, and how it is paid for.</p>
        </div>
      </div>

      <div className="settings">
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
              {insights.counts.failed} failed
            </p>
            <p className="ai-mode">
              Billing: <strong>{billing}</strong>
            </p>
            {needSource && !insights.chatgpt.connected && !insights.hasKey && (
              <p className="warn" role="alert">
                Connect ChatGPT or save an API key below before turning AI on.
              </p>
            )}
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
                onClick={() => {
                  const noSource = !insights.chatgpt.connected && !insights.hasKey;
                  if (!insights.enabled && noSource) return setNeedSource(true); // nothing to pay for requests
                  setNeedSource(false);
                  run(() => setAiEnabled(!insights.enabled));
                }}
              >
                {insights.enabled ? "Turn AI off" : "Turn AI on"}
              </button>
            </div>
          </>
        )}
      </article>

      <article className="card form">
        <h2>AI connection</h2>
        {!insights ? (
          <p className="small">Available in the deployed app.</p>
        ) : (
          <>
            <div className="segmented" role="radiogroup" aria-label="Connection type">
              {(
                [
                  ["chatgpt", "ChatGPT Plan"],
                  ["key", "API Key"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={type === value}
                  onClick={() => setPicked(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            {type === "chatgpt" ? (
              insights.chatgpt.connected ? (
                <>
                  <p className="small">Connected. Requests use your plan allowance.</p>
                  <div className="actions">
                    <button className="button secondary" disabled={busy} onClick={() => run(disconnectChatGpt)}>
                      Disconnect
                    </button>
                  </div>
                </>
              ) : !loginUrl ? (
                <>
                  <p className="small">Use your ChatGPT plan allowance instead of API credits.</p>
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
                  <ol className="steps">
                    <li>Open the sign-in page and approve plan usage.</li>
                    <li>The next page fails to load. That is expected. Copy its full address.</li>
                    <li>Paste the address below and choose Finish connecting.</li>
                  </ol>
                  <div className="paste">
                    <input
                      value={pasted}
                      onChange={(e) => setPasted(e.target.value)}
                      placeholder="http://127.0.0.1:1455/auth/callback?code=…"
                      aria-label="Address copied after signing in"
                      autoComplete="off"
                    />
                    <a
                      className="button secondary"
                      href={loginUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (isRemote()) return;
                        e.preventDefault(); // no real sign-in page in local preview
                        onNotify("Local preview: nothing to open.");
                      }}
                    >
                      Open sign-in page
                    </a>
                  </div>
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
              )
            ) : (
              <>
                <p className="small">
                  {insights.chatgpt.connected
                    ? "ChatGPT is connected and used first. Disconnect it to use this key."
                    : insights.hasKey
                      ? "A key is saved. Requests are billed to your API account."
                      : "Requests are billed to your API account."}
                </p>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-…"
                  aria-label="OpenAI API key"
                  autoComplete="off"
                />
                <div className="actions">
                  {insights.hasKey && (
                    <button className="button secondary" disabled={busy} onClick={() => run(removeApiKey)}>
                      Remove key
                    </button>
                  )}
                  <button
                    className="button"
                    disabled={busy || !apiKey.trim()}
                    onClick={() =>
                      run(async () => {
                        try {
                          return await saveApiKey(apiKey);
                        } finally {
                          setApiKey(""); // never keep the key in the page
                        }
                      })
                    }
                  >
                    Save key
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </article>
      </div>
    </section>
  );
}
