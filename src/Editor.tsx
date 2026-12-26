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
import * as monaco from "monaco-editor";
import Worker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import { MonacoBinding } from "y-monaco";
import { connect } from "./collaboration/provider";
self.MonacoEnvironment = { getWorker: () => new Worker() };
export type Room = { room_id: string; code: string; role: string };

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
    const p = connect(room.room_id, edit, setStatus);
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
      binding.destroy();
      p.destroy();
      editor.dispose();
    };
  }, [room, name]);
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
      prompt("Copy this invitation", location.href);
    }
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([instance.current?.getValue() || ""], { type: "text/plain" }),
    );
    link.download = "main.py";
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
        <button className="primary" onClick={share}>
          {copied ? <Check /> : <Link2 />}
          {copied ? "Copied" : "Invite"}
        </button>
        <button
          aria-label="Leave room"
          title="Leave room"
          onClick={() => {
            if (
              status === "Saved" ||
              confirm("Some edits may still be unsaved. Leave anyway?")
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
              <CodeXml /> main.py
            </b>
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
              title="Download main.py"
              aria-label="Download main.py"
              onClick={download}
            >
              <Download />
            </button>
          </div>
          <div ref={el} className="editor" />
        </div>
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
      </section>
      <div className="status">
        <span role="status">
          {status === "Saved" ? "✓ " : ""}
          {status}
        </span>
        <span className="spacer" />
        {position}
        <span>Python</span>
      </div>
    </main>
  );
}
