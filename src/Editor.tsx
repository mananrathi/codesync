import { manualCopy, ask } from "./feedback";
import Chat from "./Chat";
import { MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Download,
  Link2,
  LogOut,
  CodeXml,
  Check,
  WrapText,
  Users,
} from "lucide-react";
import { Console, languages, type Language } from "./Console";
import * as monaco from "monaco-editor";
import Worker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import { MonacoBinding } from "y-monaco";
import { connect } from "./collaboration/provider";
import TSWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
self.MonacoEnvironment = {
  getWorker: (_, label) =>
    label === "javascript" || label === "typescript"
      ? new TSWorker()
      : new Worker(),
};
export type Room = {
  room_id: string;
  code: string;
  role: string;
  epoch?: string;
};

type Peer = { id: number; name: string; hue: number };
export default function Editor({
  room,
  name,
  leave,
  light,
  toggle,
}: {
  light: boolean;
  toggle: React.ReactNode;
  room: Room;
  name: string;
  leave: () => void;
}) {
  const [language, setLanguage] = useState<Language>("python");
  const choose = useRef<(value: Language) => void>();
  const fileName = "main." + languages[language][1];
  const [chatOpen, openChat] = useState(() => window.innerWidth > 760);
  const [unread, countUnread] = useState(0);
  const [revision, refresh] = useState(0);
  const notifyChat = useRef<() => void>();
  const [active, setActive] = useState<Peer | null>(null);
  const [hovered, setHovered] = useState<Peer | null>(null);
  const badge = hovered ?? active;
  const [last, setLast] = useState<Peer | null>(null);
  useEffect(() => {
    if (badge) setLast(badge);
  }, [badge]);
  const el = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Connecting");
  const [css, setCss] = useState("");
  const instance = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const [people, list] = useState<string[]>([name + " (you)"]);
  const [wrap, setWrap] = useState(true);
  const [position, pos] = useState("Ln 1, Col 1");
  const [copied, notify] = useState(false);
  useEffect(() => {
    const edit = room.role !== "viewer";
    const p = connect(
      room.room_id,
      edit,
      setStatus,
      () => refresh((n) => n + 1),
      room.epoch,
    );
    notifyChat.current = p.notifyChat;
    const editor = monaco.editor.create(el.current!, {
      fontSize: 15,
      lineHeight: 26,
      fontFamily: "JetBrains Mono Variable,monospace",
      wordWrap: "on",
      padding: { top: 30 },
      scrollBeyondLastLine: false,
      language: "python",
      automaticLayout: true,
      readOnly: !edit,
      minimap: { enabled: false },
    });
    instance.current = editor;
    const settings = p.doc.getMap<string>("settings");
    const syncLanguage = () => {
      const lang = settings.get("language");
      if (lang && Object.hasOwn(languages, lang)) {
        setLanguage(lang as Language);
        monaco.editor.setModelLanguage(editor.getModel()!, lang);
      }
    };
    syncLanguage();
    settings.observe(syncLanguage);
    choose.current = (lang) => {
      if (edit) settings.set("language", lang);
    };

    editor.onDidChangeCursorPosition(({ position: p }) =>
      pos("Ln " + p.lineNumber + ", Col " + p.column),
    );
    const binding = new MonacoBinding(
      p.doc.getText("main"),
      editor.getModel()!,
      new Set([editor]),
      p.awareness,
    );
    const hue = p.doc.clientID % 360;
    p.awareness.setLocalStateField("user", { name, hue });
    p.awareness.on("change", () =>
      list(
        [...p.awareness.getStates()].map(
          ([id, s]) =>
            String(s.user?.name || "Guest").slice(0, 30) +
            (id === p.doc.clientID ? " (you)" : ""),
        ),
      ),
    );
    let activeTimer: number | undefined;
    const peers = new Map<number, Peer>();
    p.awareness.on(
      "change",
      ({
        added,
        updated,
        removed,
      }: {
        added: number[];
        updated: number[];
        removed: number[];
      }) => {
        for (const id of removed) {
          peers.delete(id);
          setActive((old) => (old?.id === id ? null : old));
          setHovered((old) => (old?.id === id ? null : old));
        }
        for (const id of [...added, ...updated]) {
          if (id === p.doc.clientID) continue;
          const state = p.awareness.getStates().get(id);
          if (!state) continue;
          const peer = {
            id,
            name: String(state.user?.name || "Guest").slice(0, 30),
            hue: id % 360,
          };
          peers.set(id, peer);
          if (state.selection) {
            setActive(peer);
            window.clearTimeout(activeTimer);
            activeTimer = window.setTimeout(() => setActive(null), 2000);
          }
        }
        setCss(
          [...peers.values()]
            .map(
              ({ id, hue }) =>
                `.yRemoteSelection-${id}{background:hsl(${hue} 80% 60%/.25)}
         .yRemoteSelectionHead-${id}{position:relative;border-left:2px solid hsl(${hue} 80% 65%)}`,
            )
            .join(""),
        );
      },
    );
    // Hit-test the caret without adding a layer that intercepts editor clicks.
    const surface = el.current!;
    function hover(event: PointerEvent) {
      for (const caret of Array.from(
        surface.querySelectorAll(".yRemoteSelectionHead"),
      )) {
        const rect = caret.getBoundingClientRect();
        if (
          Math.abs(event.clientX - rect.left) <= 5 &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom
        ) {
          const id = Number(
            caret.className.match(/yRemoteSelectionHead-(\d+)/)?.[1],
          );
          setHovered(peers.get(id) ?? null);
          return;
        }
      }
      setHovered(null);
    }
    function clearHover() {
      setHovered(null);
    }
    surface.addEventListener("pointermove", hover);
    surface.addEventListener("pointerleave", clearHover);
    editor.onDidScrollChange(clearHover);
    return () => {
      window.clearTimeout(activeTimer);
      surface.removeEventListener("pointermove", hover);
      surface.removeEventListener("pointerleave", clearHover);
      settings.unobserve(syncLanguage);
      binding.destroy();
      p.destroy();
      editor.dispose();
    };
  }, [room.room_id, room.role, room.epoch, name]);
  useEffect(() => {
    monaco.editor.defineTheme("sync", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#0e0e17",
        "editor.lineHighlightBackground": "#191826",
        "editorLineNumber.foreground": "#79778f",
        "editorCursor.foreground": "#cbb0ff",
      },
    });
    monaco.editor.setTheme(light ? "vs" : "sync");
  }, [light]);
  useEffect(() => {
    instance.current?.updateOptions({ wordWrap: wrap ? "on" : "off" });
  }, [wrap]);
  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      notify(true);
      setTimeout(() => notify(false), 2000);
    } catch {
      void manualCopy("Copy this invitation", location.href);
    }
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([instance.current?.getValue() || ""], { type: "text/plain" }),
    );
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  return (
    <main className="work">
      <style>
        {css +
          `
.tools .peer{min-width:0;max-width:32%;border-radius:8px;font:600 12px/22px "Plus Jakarta Sans Variable",sans-serif;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:white;opacity:0;transition:opacity .15s}
.tools .peer.visible{opacity:1}
.tools b,.tools button{flex-shrink:0}
@media(max-width:420px){.work .tools{gap:4px}.work .tools b{padding-right:4px}}
`}
      </style>
      <header>
        <div className="brand">
          <img src={import.meta.env.BASE_URL + "mark.svg"} alt="" />
          <span>CodeSync</span>
        </div>
        <code className="roomid">{room.code}</code>
        <span className="spacer" />
        {toggle}
        <button
          className="chatToggle"
          aria-label="Room chat"
          title="Room chat"
          aria-expanded={chatOpen}
          onClick={() => openChat(!chatOpen)}
        >
          <MessageSquare />
          {unread > 0 && <small>{unread}</small>}
        </button>
        <button className="primary" onClick={share}>
          {copied ? <Check /> : <Link2 />}
          {copied ? "Copied" : "Invite"}
        </button>
        <button
          aria-label="Leave room"
          title="Leave room"
          onClick={async () => {
            if (
              status === "Saved" ||
              (await ask(
                "Leave editor?",
                "Some edits may still be unsaved.",
                "Leave anyway",
              ))
            )
              leave();
          }}
        >
          <LogOut />
        </button>
      </header>
      <section className="desk">
        <div className="pane">
          <div className="tools">
            <b>
              <CodeXml /> {fileName}
            </b>
            <select
              aria-label="Room language"
              title="Changes highlighting for everyone. Keeps your code."
              value={language}
              disabled={room.role === "viewer"}
              onChange={(e) => choose.current?.(e.target.value as Language)}
            >
              {Object.entries(languages).map(([value, [label]]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <span
              className={"peer" + (badge ? " visible" : "")}
              title={badge?.name}
              style={{
                background: "hsl(" + ((badge ?? last)?.hue ?? 0) + " 70% 32%)",
              }}
            >
              {(badge ?? last)?.name}
            </span>
            <span className="spacer" />
            <button
              className="icon"
              title="Toggle word wrap"
              aria-label="Toggle word wrap"
              aria-pressed={wrap}
              onClick={() => setWrap(!wrap)}
            >
              <WrapText />
            </button>
            <button
              className="icon"
              title={"Download " + fileName}
              aria-label={"Download " + fileName}
              onClick={download}
            >
              <Download />
            </button>
          </div>
          <div ref={el} className="editor" />
          <Console
            key={language}
            language={language}
            read={() => instance.current?.getValue() || ""}
          />
        </div>
        <section className={"roomRail" + (chatOpen ? " expanded" : "")}>
          <aside>
            <b>
              <Users />
              In room · {people.length}
            </b>
            {people.map((v, i) => (
              <div key={i}>
                <span className="dot" />
                {v}
              </div>
            ))}
          </aside>
          <Chat
            room={room}
            name={name}
            visible={chatOpen}
            close={() => openChat(false)}
            count={countUnread}
            revision={revision}
            notify={() => notifyChat.current?.()}
          />
        </section>
      </section>
      <div className="status">
        <span role="status">
          {status === "Saved" ? "✓ " : ""}
          {status}
        </span>
        <span className="spacer" />
        {position}
        <span>{languages[language][0]}</span>
      </div>
    </main>
  );
}
