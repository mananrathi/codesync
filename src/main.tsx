import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Github,
  ArrowUpRight,
  Plus,
  Link2,
  CloudUpload,
  MousePointer2,
  CodeXml,
  X,
  ArrowRight,
  Users,
  Sun,
  Moon,
  Copy,
  Check,
} from "lucide-react";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./style.css";
import type { Room } from "./Editor";
const Editor = lazy(() => import("./Editor"));
const invite = () => location.hash.split("/join/")[1] || "";
function Preview() {
  const [copied, set] = useState(false);
  const lines = [
    <>
      <em>from</em> itertools <em>import</em> pairwise
    </>,
    "",
    <>
      <em>def</em> <b>connections</b>(team):
    </>,
    <>
      {"    "}
      <em>return</em> <b>list</b>(pairwise(team))
      <i data-name="Manan" />
    </>,
    "",
    <>
      team = [<strong>"You"</strong>, <strong>"Manan"</strong>,{" "}
      <strong>"Aditi"</strong>]
    </>,
    <>
      <b>print</b>(connections(team))
      <i data-name="Aditi" />
    </>,
    "",
  ];
  return (
    <section className="demo" aria-label="Example collaboration">
      <div className="bar">
        <CodeXml size={18} />
        main.py
        <span className="spacer" /> <small>Preview</small>
        <button
          aria-label="Copy example code"
          title="Copy example code"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                Array.from(
                  document.querySelectorAll(".line code"),
                  (n) => n.textContent,
                ).join("\n"),
              );
              set(true);
              setTimeout(() => set(false), 1800);
            } catch {
              alert("Select and copy the example manually.");
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
        </button>
      </div>
      <div className="sample">
        {lines.map((l, k) => (
          <div key={k} className="line">
            <span>{k + 1}</span>
            <code>{l}</code>
          </div>
        ))}
      </div>
      <div className="bar foot">
        <span className="dot" />
        Synced
        <span className="spacer" />
        <Users />3 collaborators
      </div>
    </section>
  );
}
function Waves() {
  return (
    <svg
      className="waves"
      viewBox="0 0 1100 720"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="silk" x2="1" y2=".25">
          <stop stopColor="#9674ff" stopOpacity="0" />
          <stop offset=".48" stopColor="#8959ff" />
          <stop offset=".85" stopColor="#cea0ff" />
          <stop offset="1" stopColor="#8251fb" />
        </linearGradient>
      </defs>
      {Array.from({ length: 65 }, (_, i) => (
        <path
          key={i}
          stroke="url(#silk)"
          strokeWidth=".95"
          opacity=".55"
          d={`M0 ${440 + i * 3} C350 ${900 - i * 6} 385 ${-390 + i * 13} 820 ${190 + i * 5} S1100 ${100 + i * 2} 1220 0`}
        />
      ))}
    </svg>
  );
}
function App() {
  const [light, theme] = useState(localStorage.theme === "light");
  const [name, setName] = useState(localStorage.displayName || "");
  const [code, setCode] = useState(invite);
  const [room, setRoom] = useState<Room | null>(null);
  const [mode, open] = useState(invite() ? "Join" : "");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    document.body.classList.toggle("light", light);
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    if (mode) dialog.current?.showModal();
    else dialog.current?.close();
    fail("");
  }, [mode]);
  useEffect(() => {
    function onHash() {
      if (!room && invite()) {
        setCode(invite());
        open("Join");
      }
    }
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [room]);
  async function enter() {
    wait(true);
    fail("");
    try {
      const { supabase } = await import("./supabase");
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        const r = await supabase.auth.signInAnonymously();
        if (r.error) throw r.error;
      }
      const { data, error } =
        mode === "Create"
          ? await supabase.rpc("create_room", {
              room_name: name.trim() + "'s room",
            })
          : await supabase.rpc("join_room", { invite: code.trim() });
      if (error) throw error;
      localStorage.displayName = name.trim();
      setCode(data.code);
      open("");
      setRoom(data);
      history.replaceState(null, "", "#/join/" + data.code);
    } catch (e: any) {
      fail(e.message || "Could not connect. Please try again.");
    } finally {
      wait(false);
    }
  }
  const toggle = (
    <button
      className="icon"
      aria-label="Switch theme"
      onClick={() => theme(!light)}
    >
      {light ? <Moon /> : <Sun />}
    </button>
  );
  if (room)
    return (
      <Suspense fallback={<p className="loading">Opening editor…</p>}>
        <Editor
          room={room}
          name={name.trim()}
          light={light}
          toggle={toggle}
          leave={() => {
            setRoom(null);
            history.replaceState(null, "", location.pathname);
          }}
        />
      </Suspense>
    );
  return (
    <div className="page">
      <nav>
        <div className="brand">
          <img src={import.meta.env.BASE_URL + "mark.svg"} alt="" />
          CodeSync
        </div>
        <span className="spacer" />
        <a
          href="https://github.com/mananrathi/codesync"
          target="_blank"
          rel="noreferrer"
        >
          <Github /> GitHub <ArrowUpRight size={15} />
        </a>
        {toggle}
      </nav>
      <main className="hero">
        <Waves />
        <div className="intro">
          <div className="eyebrow">
            <span className="dot" />
            REAL-TIME CODE EDITOR
          </div>
          <h1>
            Great code
            <br />
            starts <span>together.</span>
          </h1>
          <p>
            Share a link and write Python together. See every edit and cursor as
            it happens.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => open("Create")}>
              <Plus />
              Create room
            </button>
            <button onClick={() => open("Join")}>
              <Link2 />
              Join room
            </button>
          </div>
          <small>No account or installation needed.</small>
        </div>
        <Preview />
      </main>
      <section className="features">
        {[
          [MousePointer2, "Live cursors", "See who’s editing each line."],
          [Link2, "Invite by link", "Bring up to five people into a room."],
          [
            CloudUpload,
            "Automatic saves",
            "Reopen your room to pick up where you left off.",
          ],
        ].map(([Icon, title, desc]: any) => (
          <div key={title}>
            <Icon />
            <div>
              <b>{title}</b>
              <p>{desc}</p>
            </div>
          </div>
        ))}
      </section>
      <footer>
        <div>Built by <strong>Madhusudhan Rathi</strong></div>
        <span className="spacer" />
        <div><strong>Shiv Nadar University</strong></div>
        <small>© 2026 Madhusudhan Rathi. All rights reserved.</small>
      </footer>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) open("");
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enter();
          }}
        >
          <div className="row">
            <h2>{mode} a room</h2>
            <span className="spacer" />
            <button
              type="button"
              className="icon"
              aria-label="Close"
              disabled={busy}
              onClick={() => open("")}
            >
              <X />
            </button>
          </div>
          <label>
            Your name
            <input
              autoFocus
              required
              maxLength={30}
              value={name}
              placeholder="Display name"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {mode === "Join" && (
            <label>
              Room code
              <input
                required
                placeholder="Paste a code or invite link"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.split("/join/").pop() || "")
                }
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary"
            disabled={busy || !name.trim() || (mode === "Join" && !code.trim())}
          >
            {busy ? "Connecting…" : mode + " room"}
            <ArrowRight />
          </button>
          <small>
            Anyone with the link can edit. Keep it private. Clearing browser
            data removes your guest identity.
          </small>
        </form>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
