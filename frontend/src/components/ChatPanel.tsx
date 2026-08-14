import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatMessage } from "../api";

export function ChatPanel({
  messages,
  busy,
  onSend,
}: {
  messages: ChatMessage[];
  busy: boolean;
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    onSend(text);
  }

  return (
    <section className="panel chat">
      <header className="panel-head">
        <h1>Chat</h1>
        <span>plain English</span>
      </header>

      <div className="log">
        {messages.length === 0 ? (
          <p className="empty">Ask what's in the outline, or tell it to move something.</p>
        ) : null}

        {messages.map((msg) => (
          <div key={msg.id} className={`msg ${msg.role}`}>
            <div className="who">{msg.role === "user" ? "You" : "Agent"}</div>
            {msg.content ? <div className="txt">{msg.content}</div> : null}
            {msg.tools?.length ? (
              <ul className="tools">
                {msg.tools.map((t) => (
                  <li key={t.id}>
                    {t.name} — {t.status === "running" ? "running" : "done"}
                  </li>
                ))}
              </ul>
            ) : null}
            {msg.role === "assistant" && !msg.content && busy ? (
              <div className="txt dim">working...</div>
            ) : null}
          </div>
        ))}
        <div ref={end} />
      </div>

      <form className="compose" onSubmit={submit}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="What should change?"
          rows={2}
          disabled={busy}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(e);
            }
          }}
        />
        <button type="submit" disabled={busy || !draft.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
