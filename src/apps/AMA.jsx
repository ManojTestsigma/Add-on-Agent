import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { getUserName } from "../auth";
import { useHistory } from "../useHistory";

const INTERNAL_TOKEN = process.env.REACT_APP_INTERNAL_API_TOKEN || "";

function logAnalytics(user, input) {
  fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tab: "ama",
      row: { Timestamp: new Date().toISOString(), User: user || "Unknown", Input: input.slice(0, 200) },
    }),
  }).catch(() => {});
}

// ── Suggested questions grouped by category ────────────────────────────────
const SUGGESTED_GROUPS = [
  {
    label: "🏢 Account Prep",
    prompts: [
      "What's the State Farm story?",
      "I have a call with a large bank tomorrow — help me prep",
      "What do we know about Cisco from Gong?",
      "Give me a full briefing on Sanofi",
    ],
  },
  {
    label: "⚔️ Competitive",
    prompts: [
      "How do we beat Selenium?",
      "How does Testsigma compare to Tricentis Tosca?",
      "Why should someone pick us over Katalon?",
      "What's our answer when someone says Playwright is good enough?",
    ],
  },
  {
    label: "📊 Customer Proof",
    prompts: [
      "What customers do we have in fintech or banking?",
      "Show me our best enterprise wins",
      "What's the strongest ROI story we have?",
      "Do we have pharma or healthcare customers?",
    ],
  },
  {
    label: "🛠 Product",
    prompts: [
      "How does AI self-healing work?",
      "Do you support Salesforce and SAP testing?",
      "What does Testsigma cost?",
      "Can non-technical people write tests?",
    ],
  },
];

// ── Slack mrkdwn → clean text preprocessing ──────────────────────────────
const SLACK_EMOJI_MAP = {
  red_circle: "🔴", large_yellow_circle: "🟡", white_check_mark: "✅",
  hourglass: "⏳", robot_face: "🤖", chart_with_upwards_trend: "📈",
  warning: "⚠️", fire: "🔥", star: "⭐", rocket: "🚀", bulb: "💡",
  heavy_check_mark: "✅", x: "❌", point_right: "👉", eyes: "👀",
  tada: "🎉", memo: "📝", pushpin: "📌", link: "🔗", bar_chart: "📊",
  moneybag: "💰", handshake: "🤝", trophy: "🏆", target: "🎯",
  green_circle: "🟢", blue_circle: "🔵", white_circle: "⚪",
  arrow_right: "→", arrow_left: "←", arrow_up: "↑", arrow_down: "↓",
};

function preprocessSlack(raw) {
  let text = raw;
  // Slack links: <http://url|label> → label (url)  or  <http://url> → url
  text = text.replace(/<(https?:\/\/[^|>]+)\|([^>]+)>/g, '$2');
  text = text.replace(/<(https?:\/\/[^>]+)>/g, '$1');
  // Slack user mentions: <@U123|name> → name  or  <@U123> → @user
  text = text.replace(/<@[A-Z0-9]+\|([^>]+)>/g, '$1');
  text = text.replace(/<@[A-Z0-9]+>/g, '');
  // Slack channel mentions: <#C123|name> → #name
  text = text.replace(/<#[A-Z0-9]+\|([^>]+)>/g, '#$1');
  text = text.replace(/<#[A-Z0-9]+>/g, '');
  // Emoji codes → unicode (known) or strip colons (unknown)
  text = text.replace(/:([a-z0-9_]+):/g, (_, name) => SLACK_EMOJI_MAP[name] || '');
  // &amp; &lt; &gt;
  text = text.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  // Slack uses *bold* — convert to **bold** for our renderer
  // But be careful not to double-convert if already **bold**
  text = text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '**$1**');
  return text;
}

// ── Message renderer — handles markdown-lite formatting ───────────────────
function MessageContent({ text }) {
  const lines = preprocessSlack(text).split("\n");
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) { elements.push(<br key={i} />); i++; continue; }

    if (line.startsWith("## ")) {
      elements.push(
        <div key={i} style={{ fontSize: 13, fontWeight: 700, color: "#1A1916", marginTop: 14, marginBottom: 4 }}>
          {line.slice(3)}
        </div>
      );
      i++; continue;
    }

    if (line.startsWith("### ")) {
      elements.push(
        <div key={i} style={{ fontSize: 12, fontWeight: 700, color: "#5A5650", marginTop: 10, marginBottom: 2 }}>
          {line.slice(4)}
        </div>
      );
      i++; continue;
    }

    if (line.trim() === "---") {
      elements.push(<hr key={i} style={{ border: "none", borderTop: "1px solid #E5E1D8", margin: "10px 0" }} />);
      i++; continue;
    }

    // Markdown table
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      const rows = tableLines.map(r =>
        r.trim().slice(1, -1).split("|").map(cell => cell.trim())
      );
      const headerRow = rows[0];
      const bodyRows = rows.length > 2 ? rows.slice(2) : [];
      elements.push(
        <div key={`tbl-${i}`} style={{ overflowX: "auto", margin: "10px 0" }}>
          <table style={{
            borderCollapse: "collapse", fontSize: 12.5, width: "100%",
            border: "1px solid #E5E1D8", borderRadius: 8, overflow: "hidden",
          }}>
            <thead>
              <tr style={{ background: "#F3F0EB" }}>
                {headerRow.map((cell, j) => (
                  <th key={j} style={{
                    padding: "8px 12px", textAlign: "left", fontWeight: 700,
                    color: "#1A1916", borderBottom: "2px solid #E5E1D8",
                    borderRight: j < headerRow.length - 1 ? "1px solid #E5E1D8" : "none",
                    whiteSpace: "nowrap",
                  }}>
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr key={ri} style={{ background: ri % 2 === 0 ? "#fff" : "#FAF8F5" }}>
                  {row.map((cell, ci) => (
                    <td key={ci} style={{
                      padding: "7px 12px", color: "#3A3730", lineHeight: 1.5,
                      borderTop: "1px solid #E5E1D8",
                      borderRight: ci < row.length - 1 ? "1px solid #E5E1D8" : "none",
                    }}>
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("• ")) {
      const items = [];
      while (i < lines.length && (lines[i].startsWith("- ") || lines[i].startsWith("• "))) {
        items.push(lines[i].slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} style={{ margin: "6px 0", paddingLeft: 20, listStyle: "disc" }}>
          {items.map((item, j) => (
            <li key={j} style={{ fontSize: 13, color: "#3A3730", lineHeight: 1.6, marginBottom: 2 }}>
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ""));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} style={{ margin: "6px 0", paddingLeft: 22 }}>
          {items.map((item, j) => (
            <li key={j} style={{ fontSize: 13, color: "#3A3730", lineHeight: 1.6, marginBottom: 2 }}>
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    elements.push(
      <p key={i} style={{ margin: "4px 0", fontSize: 13, color: "#1A1916", lineHeight: 1.7 }}>
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div>{elements}</div>;
}

function renderInline(text) {
  // Split on **bold**, __bold__, and _italic_
  const parts = text.split(/(\*\*[^*]+\*\*|__[^_]+__|_[^_\n]+_)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i} style={{ fontWeight: 700, color: "#1A1916" }}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("__") && part.endsWith("__"))
      return <strong key={i} style={{ fontWeight: 700, color: "#1A1916" }}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2)
      return <em key={i} style={{ fontStyle: "italic", color: "#5A5650" }}>{part.slice(1, -1)}</em>;
    return part;
  });
}

// ── Feedback row ──────────────────────────────────────────────────────────
function FeedbackRow({ msgIdx, messages, feedbackState, setFeedbackState, userName }) {
  const fb = feedbackState[msgIdx] || {};
  const [commentText, setCommentText] = useState("");

  const thisUserMsg = (() => {
    for (let i = msgIdx - 1; i >= 0; i--) {
      if (messages[i]?.role === "user") return messages[i].content;
    }
    return "";
  })();

  const assistantText = messages[msgIdx]?.content || "";

  const submitPositive = async () => {
    if (fb.rating) return;
    setFeedbackState(prev => ({ ...prev, [msgIdx]: { rating: "positive" } }));
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tab: "ama-feedback",
        row: {
          Timestamp: new Date().toISOString(),
          User: userName || "Unknown",
          Question: thisUserMsg.slice(0, 300),
          Response: assistantText.slice(0, 300),
          Rating: "positive",
          Comment: "",
        },
      }),
    }).catch(() => {});
  };

  const submitNegative = () => {
    if (fb.rating) return;
    setFeedbackState(prev => ({ ...prev, [msgIdx]: { rating: "negative" } }));
  };

  const sendNegativeFeedback = async () => {
    setFeedbackState(prev => ({ ...prev, [msgIdx]: { ...prev[msgIdx], submitted: true } }));

    const row = {
      Timestamp: new Date().toISOString(),
      User: userName || "Unknown",
      Question: thisUserMsg.slice(0, 300),
      Response: assistantText.slice(0, 300),
      Rating: "negative",
      Comment: commentText,
    };

    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tab: "ama-feedback", row }),
    }).catch(() => {});

    const slackMsg = `👎 AMA Feedback\n*Question:* ${thisUserMsg.slice(0, 300)}\n*Response:* ${assistantText.slice(0, 200)}\n*Comment:* ${commentText || "(none)"}`;
    fetch("/api/slack", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-internal-token": INTERNAL_TOKEN },
      body: JSON.stringify({ action: "post_message", channel: "C0ARCJ3SBA7", text: slackMsg }),
    }).catch(() => {});
  };

  const btnBase = {
    background: "none", border: "1px solid transparent", borderRadius: 6,
    fontSize: 14, cursor: "pointer", padding: "3px 7px",
    transition: "all .12s", color: "#C0BAB0", fontFamily: "inherit",
  };

  if (fb.submitted) {
    return (
      <div style={{ fontSize: 11, color: "#9C978D", fontStyle: "italic", marginTop: 6 }}>
        Thanks for the feedback
      </div>
    );
  }

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        <button
          onClick={submitPositive}
          title="Good response"
          style={{
            ...btnBase,
            color: fb.rating === "positive" ? "#22C55E" : "#C0BAB0",
            borderColor: fb.rating === "positive" ? "rgba(34,197,94,0.3)" : "transparent",
            background: fb.rating === "positive" ? "rgba(34,197,94,0.08)" : "none",
          }}
        >👍</button>
        <button
          onClick={submitNegative}
          title="Bad response"
          style={{
            ...btnBase,
            color: fb.rating === "negative" ? "#F87171" : "#C0BAB0",
            borderColor: fb.rating === "negative" ? "rgba(248,113,113,0.3)" : "transparent",
            background: fb.rating === "negative" ? "rgba(248,113,113,0.08)" : "none",
          }}
        >👎</button>
      </div>

      {fb.rating === "negative" && !fb.submitted && (
        <div style={{ marginTop: 8, maxWidth: 480 }}>
          <textarea
            value={commentText}
            onChange={e => setCommentText(e.target.value)}
            placeholder="What was wrong? (optional)"
            rows={2}
            style={{
              width: "100%", borderRadius: 8, border: "1px solid #E5E1D8",
              padding: "8px 10px", fontSize: 12, fontFamily: "inherit",
              color: "#1A1916", background: "#F9F7F4", resize: "vertical",
              outline: "none", boxSizing: "border-box",
            }}
          />
          <button
            onClick={sendNegativeFeedback}
            style={{
              marginTop: 6, padding: "6px 14px", borderRadius: 7, border: "none",
              background: "#D94F0A", color: "#fff", fontSize: 12, fontWeight: 600,
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Send feedback
          </button>
        </div>
      )}

      {fb.rating === "positive" && (
        <div style={{ fontSize: 11, color: "#22C55E", marginTop: 4, fontStyle: "italic" }}>
          👍 Glad that helped!
        </div>
      )}
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────
export default function AMA() {
  const location = useLocation();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [feedbackState, setFeedbackState] = useState({});
  const [showHistory, setShowHistory] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const userName = getUserName();
  const { entries: historyEntries, saveEntry, deleteEntry, relativeTime } = useHistory("ama");

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, statusMsg]);

  const sendMessage = useCallback(async (questionOverride) => {
    const q = (questionOverride || input).trim();
    if (!q || loading) return;

    setInput("");
    setLoading(true);
    logAnalytics(userName, q);

    setMessages(prev => [...prev, { role: "user", content: q }]);
    setMessages(prev => [...prev, { role: "assistant", content: "", streaming: true }]);

    try {
      setStatusMsg("📋 Asking Attive…");

      const res = await fetch("/api/ama", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-token": INTERNAL_TOKEN },
        body: JSON.stringify({ question: q }),
      });

      const data = await res.json();
      setStatusMsg("");

      if (!res.ok) {
        setMessages(prev => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: "assistant",
            content: `⚠️ Error: ${data.error || "Something went wrong. Please try again."}`,
            streaming: false,
          };
          return copy;
        });
        return;
      }

      const text = data.text || "No response from Attive.";
      setMessages(prev => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: "assistant", content: text, streaming: false };
        return copy;
      });

      // Save to history
      if (text && !text.startsWith("⚠️") && text !== "No response from Attive.") {
        saveEntry({ question: q }, { text }, q.slice(0, 80));
      }

    } catch (err) {
      setStatusMsg("");
      setMessages(prev => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: "assistant", content: `⚠️ ${err.message}`, streaming: false };
        return copy;
      });
    } finally {
      setLoading(false);
      setStatusMsg("");
    }
  }, [input, loading, userName, saveEntry]);

  // Auto-send question passed via ?q= from home page
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get("q");
    if (q && q.trim()) sendMessage(q.trim());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const clearChat = () => { setMessages([]); setInput(""); setFeedbackState({}); setStatusMsg(""); };

  const hasMessages = messages.length > 0;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#F9F7F4",
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      display: "flex", flexDirection: "column",
    }}>

      {/* ── Header ── */}
      <div style={{
        padding: "20px 32px 16px",
        borderBottom: "1px solid #E5E1D8",
        background: "#fff",
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 9,
              background: "linear-gradient(135deg, #D94F0A, #F97316)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 16,
            }}>🧠</div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 800, color: "#18160F" }}>AMA</div>
              <div style={{ fontSize: 11, color: "#9C978D", marginTop: 1 }}>
                Ask anything about Testsigma — powered by Attive
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <button
            onClick={() => setShowHistory(h => !h)}
            title="History"
            style={{
              padding: "7px 12px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              border: showHistory ? "1px solid rgba(217,79,10,0.3)" : "1px solid #E5E1D8",
              background: showHistory ? "rgba(217,79,10,0.08)" : "#fff",
              color: showHistory ? "#D94F0A" : "#9C978D",
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            🕐 {historyEntries.length > 0 ? historyEntries.length : ""}
          </button>
          {hasMessages && (
            <button
              onClick={clearChat}
              style={{
                padding: "7px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600,
                border: "1px solid #E5E1D8", background: "#fff", color: "#9C978D",
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Chat area ── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "24px 0" }}>
        <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 24px" }}>

          {/* Empty state with suggested questions */}
          {!hasMessages && (
            <div style={{ textAlign: "center", paddingTop: 48 }}>
              <div style={{ fontSize: 40, marginBottom: 16 }}>🧠</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#1A1916", marginBottom: 8 }}>
                What do you want to know?
              </div>
              <div style={{ fontSize: 14, color: "#9C978D", marginBottom: 40, lineHeight: 1.6 }}>
                Ask about Testsigma's product, customers, pricing, competitive landscape, or any deal you're working on.
              </div>

              <div style={{ maxWidth: 720, margin: "0 auto", textAlign: "left" }}>
                {SUGGESTED_GROUPS.map(group => (
                  <div key={group.label} style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#9C978D", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>
                      {group.label}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {group.prompts.map(q => (
                        <button
                          key={q}
                          onClick={() => sendMessage(q)}
                          style={{
                            padding: "8px 14px", borderRadius: 20, fontSize: 12, fontWeight: 500,
                            border: "1px solid #E5E1D8", background: "#fff", color: "#5A5650",
                            cursor: "pointer", fontFamily: "inherit", transition: "all .12s",
                            lineHeight: 1.4,
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.borderColor = "#D94F0A";
                            e.currentTarget.style.color = "#D94F0A";
                            e.currentTarget.style.background = "rgba(217,79,10,0.05)";
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.borderColor = "#E5E1D8";
                            e.currentTarget.style.color = "#5A5650";
                            e.currentTarget.style.background = "#fff";
                          }}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg, idx) => (
            <div key={idx}>
              <div
                style={{
                  display: "flex",
                  justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                  marginBottom: 4,
                }}
              >
                {msg.role === "assistant" && (
                  <div style={{
                    width: 28, height: 28, borderRadius: 7, flexShrink: 0,
                    background: "linear-gradient(135deg, #D94F0A, #F97316)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, marginRight: 10, marginTop: 2,
                  }}>🧠</div>
                )}
                <div style={{
                  maxWidth: "82%",
                  background: msg.role === "user" ? "#1A1916" : "#fff",
                  color: msg.role === "user" ? "#F0EDE6" : "#1A1916",
                  border: msg.role === "user" ? "none" : "1px solid #E5E1D8",
                  borderRadius: msg.role === "user" ? "14px 14px 4px 14px" : "4px 14px 14px 14px",
                  padding: "12px 16px",
                  boxShadow: msg.role === "assistant" ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
                }}>
                  {msg.role === "user" ? (
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6 }}>{msg.content}</p>
                  ) : (
                    <>
                      {msg.content
                        ? <MessageContent text={msg.content} />
                        : <span style={{ color: "#9C978D", fontSize: 13 }}>Asking Attive…</span>
                      }
                      {msg.streaming && (
                        <span style={{
                          display: "inline-block", width: 8, height: 14,
                          background: "#D94F0A", borderRadius: 2, marginLeft: 2,
                          animation: "blink .7s step-end infinite", verticalAlign: "text-bottom",
                        }} />
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Status message below user bubble (while loading) */}
              {msg.role === "user" && idx === messages.length - 2 && statusMsg && (
                <div style={{
                  display: "flex", justifyContent: "flex-end",
                  marginBottom: 12, paddingRight: 0,
                }}>
                  <span style={{ fontSize: 11, color: "#9C978D", fontStyle: "italic" }}>
                    {statusMsg}
                  </span>
                </div>
              )}

              {/* Feedback row for completed assistant messages */}
              {msg.role === "assistant" && !msg.streaming && msg.content && !msg.content.startsWith("⚠️") && (
                <div style={{ paddingLeft: 38, marginBottom: 12 }}>
                  <FeedbackRow
                    msgIdx={idx}
                    messages={messages}
                    feedbackState={feedbackState}
                    setFeedbackState={setFeedbackState}
                    userName={userName}
                  />
                </div>
              )}
            </div>
          ))}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* ── Input bar ── */}
      <div style={{
        borderTop: "1px solid #E5E1D8", background: "#fff",
        padding: "16px 24px",
      }}>
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div style={{
            display: "flex", gap: 10, alignItems: "flex-end",
            background: "#F9F7F4", border: "1.5px solid #E5E1D8",
            borderRadius: 12, padding: "8px 8px 8px 16px",
            transition: "border-color .15s",
          }}
            onFocusCapture={e => e.currentTarget.style.borderColor = "#D94F0A"}
            onBlurCapture={e => e.currentTarget.style.borderColor = "#E5E1D8"}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about Testsigma…"
              rows={1}
              disabled={loading}
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                fontSize: 13, color: "#1A1916", fontFamily: "inherit",
                resize: "none", lineHeight: 1.5, paddingTop: 4,
                maxHeight: 120, overflowY: "auto",
              }}
              onInput={e => {
                e.target.style.height = "auto";
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
              }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              style={{
                width: 36, height: 36, borderRadius: 8, border: "none", flexShrink: 0,
                background: !input.trim() || loading ? "#E5E1D8" : "#D94F0A",
                color: "white", cursor: !input.trim() || loading ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 15, transition: "background .15s",
              }}
            >
              {loading ? "⏳" : "↑"}
            </button>
          </div>
          <div style={{ fontSize: 11, color: "#C0BAB0", marginTop: 6, textAlign: "center" }}>
            Enter to send · Shift+Enter for new line · Powered by Attive
          </div>
        </div>
      </div>

      {/* ── History panel ── */}
      {showHistory && (
        <div style={{
          position: "fixed", top: 0, right: 0, bottom: 0, width: 340,
          background: "#fff", borderLeft: "1px solid #E5E1D8",
          boxShadow: "-4px 0 24px rgba(0,0,0,0.08)", zIndex: 100,
          display: "flex", flexDirection: "column",
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}>
          <div style={{
            padding: "16px 20px", borderBottom: "1px solid #E5E1D8",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1916" }}>
              🕐 History ({historyEntries.length})
            </div>
            <button
              onClick={() => setShowHistory(false)}
              style={{
                background: "none", border: "none", fontSize: 18, color: "#9C978D",
                cursor: "pointer", padding: "2px 6px", lineHeight: 1,
              }}
            >×</button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
            {historyEntries.length === 0 && (
              <div style={{ padding: "32px 20px", textAlign: "center", color: "#9C978D", fontSize: 13 }}>
                No history yet. Ask a question and it will appear here.
              </div>
            )}
            {historyEntries.map(entry => (
              <div
                key={entry.id}
                style={{
                  padding: "12px 20px", borderBottom: "1px solid #F0EDE8",
                  cursor: "pointer", transition: "background .1s",
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#F5F2EE"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "#1A1916", lineHeight: 1.4, marginBottom: 4 }}>
                  {entry.label}
                </div>
                <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 8 }}>
                  {relativeTime(entry.ts)}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    onClick={() => {
                      setMessages([
                        { role: "user", content: entry.input.question },
                        { role: "assistant", content: entry.output.text, streaming: false },
                      ]);
                      setFeedbackState({});
                      setShowHistory(false);
                    }}
                    style={{
                      padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                      border: "1px solid #E5E1D8", background: "#fff", color: "#5A5650",
                      cursor: "pointer", fontFamily: "inherit",
                    }}
                  >Load</button>
                  <button
                    onClick={() => {
                      setShowHistory(false);
                      sendMessage(entry.input.question);
                    }}
                    style={{
                      padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                      border: "1px solid rgba(217,79,10,0.3)", background: "rgba(217,79,10,0.08)",
                      color: "#D94F0A", cursor: "pointer", fontFamily: "inherit",
                    }}
                  >Re-run</button>
                  <button
                    onClick={() => deleteEntry(entry.id)}
                    title="Delete"
                    style={{
                      padding: "4px 8px", borderRadius: 6, fontSize: 11,
                      border: "1px solid transparent", background: "none", color: "#C0BAB0",
                      cursor: "pointer", fontFamily: "inherit", marginLeft: "auto",
                    }}
                  >🗑</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
      `}</style>
    </div>
  );
}
