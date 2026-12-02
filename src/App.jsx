import { useEffect, useRef, useState } from "react";

const GREETING = {
  role: "assistant",
  content: "Hi, I'm Calm. I'm an AI companion, not a therapist. How are you feeling right now?",
};

// Minimal renderer for **bold** and line breaks
function Text({ children }) {
  return String(children ?? "").split("\n").map((line, i) => (
    <p key={i}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
        part.startsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : part
      )}
    </p>
  ));
}

export default function App() {
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(1) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Chat request failed (${res.status}).`);
      }
      if (typeof data?.reply !== "string" || !data.reply.trim()) {
        throw new Error("The agent returned an empty response.");
      }
      setMessages([...next, { role: "assistant", content: data.reply, crisis: data.crisis }]);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Please try again.";
      setMessages([
        ...next,
        {
          role: "assistant",
          content: `I couldn't get a reply just now. ${detail} If you're running locally, start the app with Vercel's development server so /api/chat is available.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <header>
        <h1>Calm</h1>
        <p>A place to put things down for a while. If you are in danger, call 14416 (India) or 112.</p>
      </header>

      <section className="chat" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role} ${m.crisis ? "crisis" : ""}`}>
            <Text>{m.content}</Text>
          </div>
        ))}
        {loading && <div className="msg assistant typing">Thinking with you…</div>}
        <div ref={endRef} />
      </section>

      <div className="composer">
        <textarea
          rows={2}
          value={input}
          placeholder="Write what's on your mind"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button onClick={send} disabled={loading || !input.trim()}>Send</button>
      </div>
    </main>
  );
}
