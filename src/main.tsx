import { notice } from "./feedback";
import { SignIn, Rooms, restore, accountName } from "./account";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { UserRound } from "lucide-react";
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
const Editor = lazy(() => import("./Session"));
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
              void notice(
                "Select and copy the example manually.",
                "Clipboard unavailable",
              );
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
  const [user, identify] = useState<User | null>(null);
  const [ready, mark] = useState(false);
  const [authError, authFail] = useState("");
  const [back, remember] = useState("");
  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      identify(session?.user ?? null);
      if (event === "SIGNED_OUT") {
        setRoom(null);
        setName("");
        open("");
        localStorage.removeItem("displayName");
        history.replaceState(null, "", location.pathname);
      }
    });
    async function init() {
      const result = await restore();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      const current = session?.user ?? null;
      identify(current);
      if (current && !current.is_anonymous)
        setName(
          localStorage.getItem("name:" + current.id) || accountName(current),
        );
      if (result) {
        if (result.code) setCode(result.code);
        if (result.error) {
          authFail(result.error);
          remember(result.mode);
          open("Account");
        } else open(result.mode);
      }
      mark(true);
    }
    init().catch(() => {
      authFail("Could not restore this session.");
      mark(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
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
    if (ready && mode) dialog.current?.showModal();
    else dialog.current?.close();
    fail("");
  }, [mode, ready]);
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
      if (session?.user && !session.user.is_anonymous)
        localStorage.setItem("name:" + session.user.id, name.trim());
      else localStorage.displayName = name.trim();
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
  if (!ready) return <p className="loading">Opening CodeSync…</p>;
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
        <button
          className="accountButton"
          onClick={() => {
            remember("");
            authFail("");
            open("Account");
          }}
        >
          <UserRound />
          <span>{user ? "My rooms" : "Sign in"}</span>
        </button>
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
            Share a link and code together in five languages. See every edit and
            cursor as it happens.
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
        <div>
          Built by <strong>Madhusudhan Rathi</strong>
        </div>
        <span className="spacer" />
        <div>
          <strong>Shiv Nadar University</strong>
        </div>
        <div className="policyLinks"><a href={import.meta.env.BASE_URL+"privacy.html"}>Privacy Policy</a><a href={import.meta.env.BASE_URL+"terms.html"}>Terms of Service</a></div>
        <small>© 2026 Madhusudhan Rathi. All rights reserved.</small>
      </footer>
      <dialog
        ref={dialog}
        className={mode === "Account" && user ? "dashboard" : ""}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) open("");
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mode !== "Account") enter();
          }}
        >
          <div className="row">
            <h2>
              {mode === "Account"
                ? user
                  ? "Dashboard"
                  : "Sign in"
                : mode + " a room"}
            </h2>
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
          {mode === "Account" ? (
            <>
              {authError && <p role="alert">{authError}</p>}
              {user && (
                <Rooms
                  user={user}
                  join={(s) => {
                    setCode(s);
                    open("Join");
                  }}
                  logout={async () => {
                    const { error } = await supabase.auth.signOut({
                      scope: "local",
                    });
                    if (error) authFail(error.message);
                  }}
                />
              )}
              {(!user || user.is_anonymous) && (
                <SignIn user={user} mode={back || "Account"} code={code} />
              )}
              <button
                type="button"
                className="primary"
                onClick={() => open(back && back !== "Account" ? back : "")}
              >
                {back && back !== "Account"
                  ? "Back to room"
                  : !user
                    ? "Continue as guest"
                    : "Back to home"}
              </button>
            </>
          ) : (
            <>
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
                disabled={
                  busy || !name.trim() || (mode === "Join" && !code.trim())
                }
              >
                {busy ? "Connecting…" : mode + " room"}
                <ArrowRight />
              </button>
              <small>
                Anyone with the link can edit. Keep it private.{" "}
                {(!user || user.is_anonymous) &&
                  "Clearing browser data removes your guest identity."}
              </small>
              {(!user || user.is_anonymous) && (
                <button
                  type="button"
                  disabled={busy}
                  className="switchAccount"
                  onClick={() => {
                    remember(mode);
                    authFail("");
                    open("Account");
                  }}
                >
                  Sign in with GitHub or Google
                </button>
              )}
            </>
          )}
        </form>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
