import { ask, renameRoom } from "./feedback";
import { useEffect, useState } from "react";
import { Github, LogOut, ArrowRight, UserRound, History } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase, providers } from "./supabase";
import "./account.css";

const key = "codesync.auth.return";
export const accountName = (u: User) =>
  String(
    u.user_metadata?.full_name ||
      u.user_metadata?.name ||
      u.user_metadata?.user_name ||
      "Coder",
  ).slice(0, 30);
export async function restore() {
  const query = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const code = query.get("code");
  const rejected = query.has("error") || hash.has("error");
  if (!code && !rejected) return null;
  const raw = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  let back = { mode: "Account", code: "", at: 0 };
  try {
    if (raw) back = JSON.parse(raw);
  } catch {}
  let error = "";
  try {
    if (!back.at || Date.now() - back.at > 1800000)
      throw Error("Session expired");
    if (rejected || !code) throw Error("Sign-in cancelled");
    const result = await supabase.auth.exchangeCodeForSession(code);
    if (result.error) throw result.error;
  } catch {
    error =
      "Sign-in did not finish. Retry in this tab. If that identity already has an account, use existing account sign-in.";
  } finally {
    history.replaceState(
      null,
      "",
      location.pathname +
        (back.mode === "Join" && back.code
          ? "#/join/" + encodeURIComponent(back.code)
          : ""),
    );
  }
  return { ...back, error };
}
export function SignIn({
  user,
  mode,
  code,
}: {
  user: User | null;
  mode: string;
  code: string;
}) {
  const [available, set] = useState<Record<string, boolean> | null>(null);
  const [busy, working] = useState(false);
  const [err, fail] = useState("");
  const [link, keep] = useState(false);
  useEffect(() => {
    providers()
      .then(set)
      .catch(() =>
        fail(
          "Could not check sign-in providers. Try again or use guest access.",
        ),
      );
  }, []);
  async function start(provider: "github" | "google") {
    if (
      user?.is_anonymous &&
      !link &&
      !(await ask(
        "Switch accounts?",
        "Your guest rooms and host rights won’t transfer. Cancel if you need to keep them.",
        "Continue",
      ))
    )
      return;
    working(true);
    fail("");
    try {
      const invite = /^[0-9a-f]{16}$/i.test(code.trim()) ? code.trim() : "";
      sessionStorage.setItem(
        key,
        JSON.stringify({ mode, code: invite, at: Date.now() }),
      );
      const args = {
        provider,
        options: {
          redirectTo: new URL(import.meta.env.BASE_URL, location.origin).href,
          skipBrowserRedirect: true,
        },
      };
      const response = link
        ? await supabase.auth.linkIdentity(args)
        : await supabase.auth.signInWithOAuth(args);
      if (response.error || !response.data.url) throw Error();
      location.assign(response.data.url);
    } catch {
      sessionStorage.removeItem(key);
      fail(
        link
          ? "Could not link this guest. For an existing account, uncheck the box above and sign in again."
          : "Unable to start sign-in. Check your connection and retry.",
      );
      working(false);
    }
  }
  return (
    <section className="authChoices">
      <small className="loginPrivacy">CodeSync uses your email and profile for sign-in and your display name. <a target="_blank" rel="noopener noreferrer" href={import.meta.env.BASE_URL+"privacy.html"}>Privacy Policy</a> · <a target="_blank" rel="noopener noreferrer" href={import.meta.env.BASE_URL+"terms.html"}>Terms of Service</a></small>
      {user?.is_anonymous && (
        <>
          <label className="linkOption">
            <input
              type="checkbox"
              checked={link}
              onChange={(e) => keep(e.target.checked)}
              disabled={busy}
            />
            Link a new account to keep guest rooms
          </label>
          <small>
            {link
              ? "Use a Google or GitHub account you haven’t used here before. Linking must be enabled."
              : "Already used CodeSync? Leave this unchecked to sign in. Guest rooms stay separate."}
          </small>
        </>
      )}
      {(["github", "google"] as const).map((p) => (
        <button
          key={p}
          type="button"
          disabled={busy || !available?.[p]}
          onClick={() => start(p)}
        >
          {p === "github" ? <Github /> : <b aria-hidden="true">G</b>}Continue
          with {p === "github" ? "GitHub" : "Google"}
          {available && !available[p] ? " · off" : ""}
        </button>
      ))}
      {available && !available.github && !available.google && (
        <small>
          Social sign-in is not enabled yet. Guest access is available.
        </small>
      )}
      {err && <p role="alert">{err}</p>}
    </section>
  );
}
import { Star, Pencil, Trash2 } from "lucide-react";
type Entry = {
  id: string;
  name: string;
  code: string;
  owner: string;
  created_at: string;
  room_members: {
    user_id: string;
    role: string;
    last_opened_at: string | null;
  }[];
  room_stars: unknown[];
};
export function Rooms({
  user,
  join,
  logout,
}: {
  user: User;
  join: (s: string) => void;
  logout: () => void;
}) {
  const [rows, list] = useState<Entry[]>([]),
    [notice, set] = useState("Loading rooms…"),
    [query, search] = useState(""),
    [tab, pick] = useState("All"),
    [version, reload] = useState(0),
    [busy, wait] = useState(false);
  const mine = (r: Entry) => r.room_members.find((m) => m.user_id === user.id);
  const date = (r: Entry) => mine(r)?.last_opened_at || r.created_at;
  useEffect(() => {
    let active = true;
    supabase
      .from("rooms")
      .select(
        "id,name,code,owner,created_at,room_members(user_id,role,last_opened_at),room_stars(room_id)",
      )
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (!active) return;
        list(
          (data || []).sort(
            (a, b) => Date.parse(date(b)) - Date.parse(date(a)),
          ),
        );
        set(
          error
            ? "Could not load your rooms. Reopen the dashboard to retry. Error " +
                (error.code || "network") +
                ""
            : data?.length
              ? ""
              : "Create or join a room to see it here.",
        );
      });
    return () => {
      active = false;
    };
  }, [user.id, version]);
  async function change(r: Entry, action: string) {
    const value =
      action === "rename" ? (await renameRoom(r.name))?.trim() : null;
    if (action === "rename" && (!value || value === r.name)) return;
    if (value && value.length > 60)
      return set("Choose a name up to 60 characters.");
    if (
      action === "delete" &&
      !(await ask(
        "Delete room?",
        "Permanently delete " + r.name + " and all code and chat for everyone?",
        "Delete room",
      ))
    )
      return;
    if (
      action === "leave" &&
      !(await ask(
        "Leave room?",
        "Leave " + r.name + "? All existing invite links will expire.",
        "Leave room",
      ))
    )
      return;
    wait(true);
    const { error } =
      action === "star"
        ? r.room_stars.length
          ? await supabase.from("room_stars").delete().eq("room_id", r.id)
          : await supabase.from("room_stars").insert({ room_id: r.id })
        : await supabase.rpc("manage_room", {
            p_room: r.id,
            p_action: action,
            p_value: value,
          });
    wait(false);
    if (error) set(error.message);
    else reload((v) => v + 1);
  }
  const groups: Record<string, Entry[]> = {
    All: rows,
    Created: rows.filter((r) => r.owner === user.id),
    Joined: rows.filter((r) => r.owner !== user.id),
    Starred: rows.filter((r) => r.room_stars.length),
  };
  const visible = groups[tab].filter((r) =>
    r.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="history">
      <div className="row">
        <UserRound />
        <b>{user.is_anonymous ? "Guest session" : accountName(user)}</b>
        <span className="spacer" />
        {!user.is_anonymous && (
          <button type="button" onClick={logout}>
            <LogOut />
            Sign out
          </button>
        )}
      </div>
      <h3>
        <History size={17} />
        My rooms
      </h3>
      <input
        type="search"
        placeholder="Search rooms"
        aria-label="Search rooms"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="filters">
        {Object.keys(groups).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            onClick={() => pick(k)}
          >
            {k} · {groups[k].length}
          </button>
        ))}
      </div>
      <div className="shelves">
        {visible.map((r) => {
          const host = r.owner === user.id,
            star = !!r.room_stars.length;
          return (
            <article key={r.id}>
              <button
                type="button"
                className="resume"
                onClick={() => join(r.code)}
              >
                <span>
                  {r.name}
                  <small>
                    {mine(r)?.role} · {r.room_members.length} members ·{" "}
                    {mine(r)?.last_opened_at ? "Opened" : "Created"}{" "}
                    {new Date(date(r)).toLocaleDateString()}
                  </small>
                </span>
                <ArrowRight />
              </button>
              <button
                type="button"
                disabled={busy}
                title="Favourite"
                aria-label="Favourite"
                aria-pressed={star}
                onClick={() => change(r, "star")}
              >
                <Star fill={star ? "currentColor" : "none"} />
              </button>
              {host && (
                <button
                  type="button"
                  disabled={busy}
                  title="Rename"
                  aria-label="Rename"
                  onClick={() => change(r, "rename")}
                >
                  <Pencil />
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                title={host ? "Delete room" : "Leave permanently"}
                aria-label={host ? "Delete room" : "Leave permanently"}
                onClick={() => change(r, host ? "delete" : "leave")}
              >
                {host ? <Trash2 /> : <LogOut />}
              </button>
            </article>
          );
        })}
      </div>
      <small role="status">
        {notice ||
          (!visible.length
            ? "No matching rooms."
            : rows.length === 100
              ? "Showing the 100 newest rooms."
              : "")}
      </small>
    </section>
  );
}
