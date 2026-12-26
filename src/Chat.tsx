import { ask, manualCopy } from "./feedback";
import { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  SendHorizontal,
  Trash2,
  X,
  CodeXml,
  Copy,
  Check,
} from "lucide-react";
import type { Room } from "./Editor";
import { supabase } from "./supabase";
import "./chat.css";
type Message = {
  id: number;
  body: string;
  sender: string;
  display_name: string;
  created_at: string;
};
type Props = {
  room: Room;
  name: string;
  visible: boolean;
  close: () => void;
  count: (n: number) => void;
  revision: number;
  notify: () => void;
};
function Body({ text }: { text: string }) {
  const [copied, set] = useState(false);
  if (!text.startsWith("```") || !text.endsWith("```") || text.length < 6)
    return <p>{text}</p>;
  const code = text.slice(3, -3).replace(/^\n|\n$/g, "");
  return (
    <section className="snippet">
      <button
        aria-label="Copy snippet"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            set(true);
            setTimeout(() => set(false), 1500);
          } catch {
            void manualCopy("Copy snippet", code);
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
      </button>
      <pre>{code}</pre>
    </section>
  );
}
export default function Chat({
  room,
  name,
  visible,
  close,
  count,
  revision,
  notify,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [me, identify] = useState("");
  const [draft, write] = useState("");
  const [snippet, setSnippet] = useState(false);
  const [sending, busy] = useState(false);
  const [problem, fail] = useState("");
  const [connection, status] = useState("Loading messages…");
  const [limit, more] = useState(40);
  const [older, hasOlder] = useState(false);
  const [tick, reload] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  const sticky = useRef(true);
  const lastSeen = useRef<number | null>(null);
  const request = useRef(0);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => identify(data.session?.user.id || ""));
    const retry = () => reload((n) => n + 1);
    const timer = setInterval(() => {
      if (!document.hidden) retry();
    }, 60000);
    window.addEventListener("focus", retry);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", retry);
    };
  }, []);
  // Broadcasts only invalidate the list. Supabase checks room membership for every read.
  useEffect(() => {
    const seq = ++request.current;
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from("room_chat")
        .select("id,body,sender,display_name,created_at")
        .eq("room_id", room.room_id)
        .order("id", { ascending: false })
        .limit(limit + 1);
      if (seq !== request.current) return;
      if (error) {
        status(
          error.code === "PGRST205" || error.code === "42P01"
            ? "Run 002_chat.sql in Supabase to enable chat."
            : "Chat unavailable. Check your connection.",
        );
        return;
      }
      status("");
      hasOlder(data.length > limit);
      const rows = data.slice(0, limit).reverse();
      if (lastSeen.current === null) lastSeen.current = rows.at(-1)?.id ?? 0;
      setMessages(rows);
    }, 110);
    return () => {
      clearTimeout(timer);
      request.current++;
    };
  }, [revision, tick, room.room_id, limit]);
  useEffect(() => {
    if (!visible) {
      count(
        messages.filter(
          (m) => m.id > (lastSeen.current ?? 0) && m.sender !== me,
        ).length,
      );
      return;
    }
    lastSeen.current = Math.max(
      lastSeen.current ?? 0,
      messages.at(-1)?.id ?? 0,
    );
    count(0);
    if (sticky.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [messages, visible, me, count]);
  function changed() {
    reload((n) => n + 1);
    notify();
  }
  async function remove(id: number) {
    if (
      !(await ask(
        "Delete message?",
        "This removes the message for everyone.",
        "Delete",
      ))
    )
      return;
    const { error } = await supabase
      .from("room_chat")
      .delete()
      .eq("room_id", room.room_id)
      .eq("id", id);
    if (error) fail("Could not delete this message.");
    else {
      fail("");
      changed();
    }
  }
  async function send() {
    if (!draft.trim() || sending || connection) return;
    busy(true);
    fail("");
    const body = snippet ? "```\n" + draft + "\n```" : draft.trim();
    const { error } = await supabase
      .from("room_chat")
      .insert({ room_id: room.room_id, display_name: name, body });
    busy(false);
    if (error) {
      fail(
        error.message.includes("Slow down")
          ? error.message
          : "Send failed. Your draft is still here.",
      );
      return;
    }
    write("");
    setSnippet(false);
    sticky.current = true;
    changed();
    requestAnimationFrame(() => input.current?.focus());
  }
  return (
    <section className="roomChat" hidden={!visible} aria-label="Messages">
      <div className="chatHead">
        <MessageSquare />
        Room chat
        <span className="spacer" />
        <button onClick={close} aria-label="Close chat">
          <X />
        </button>
      </div>
      <div
        className="messages"
        ref={log}
        role="log"
        onScroll={(e) => {
          const l = e.currentTarget;
          sticky.current = l.scrollHeight - l.scrollTop - l.clientHeight < 55;
        }}
      >
        {connection ? (
          <p>{connection}</p>
        ) : !messages.length ? (
          <div className="empty">
            <MessageSquare />
            <b>Start the conversation</b>
            <p>Share a message or code snippet with this room.</p>
          </div>
        ) : null}
        {older && (
          <button
            onClick={() => {
              sticky.current = false;
              more((n) => n + 40);
            }}
          >
            Load earlier messages
          </button>
        )}
        {messages.map((m) => (
          <article key={m.id}>
            <div>
              <b title={m.display_name}>
                {m.sender === me ? "You" : m.display_name}
              </b>
              <time dateTime={m.created_at}>
                {new Date(m.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
              {(room.role === "host" || m.sender === me) && (
                <button
                  title="Delete message"
                  aria-label="Delete message"
                  onClick={() => remove(m.id)}
                >
                  <Trash2 />
                </button>
              )}
            </div>
            <Body text={m.body} />
          </article>
        ))}
      </div>
      {problem && <small role="alert">{problem}</small>}
      {room.role === "viewer" ? (
        <small>Read-only chat</small>
      ) : (
        <div className="compose">
          <textarea
            ref={input}
            aria-label="Room message"
            maxLength={1992}
            readOnly={sending}
            value={draft}
            onChange={(e) => write(e.target.value)}
            placeholder={
              snippet ? "Paste a code snippet…" : "Message the room…"
            }
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div>
            <button
              aria-pressed={snippet}
              title="Code snippet"
              aria-label="Code snippet"
              onClick={() => setSnippet(!snippet)}
            >
              <CodeXml />
            </button>
            <small>
              {snippet ? "Code snippet" : "Shift + Enter for newline"}
            </small>
            <span className="spacer" />
            <button
              className="send"
              aria-label="Send message"
              disabled={!!connection || !draft.trim() || sending}
              onClick={send}
            >
              <SendHorizontal />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
