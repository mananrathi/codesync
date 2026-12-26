import { ask, notice } from "./feedback";
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  type ComponentProps,
} from "react";
import { Settings2, X } from "lucide-react";
import Editor, { type Room } from "./Editor";
import { supabase } from "./supabase";
type Member = { user_id: string; role: string; display_name: string | null };
type Detail = {
  name: string;
  code: string;
  channel_epoch: string | null;
  room_members: Member[];
  role: string;
};
export default function Session(props: ComponentProps<typeof Editor>) {
  const id = props.room.room_id;
  const [info, set] = useState<Detail | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const panel = useRef<HTMLDialogElement>(null),
    refresh = useRef(() => {});
  useEffect(() => {
    let active = true,
      sequence = 0,
      uid = "";
    async function read() {
      const ticket = ++sequence;
      const { data, error } = await supabase
        .from("rooms")
        .select(
          "name,code,channel_epoch,room_members(user_id,role,display_name)",
        )
        .eq("id", id)
        .maybeSingle();
      if (!active || ticket !== sequence) return;
      if (error) {
        fail("Unable to refresh access. Check your connection.");
        return;
      }
      const me = data?.room_members.find((m: Member) => m.user_id === uid);
      if (!data || !me) {
        active = false;
        props.leave();
        void notice(
          "You no longer have access to this room. Ask the host for a new invitation.",
          "Room access ended",
        );
        return;
      }
      history.replaceState(null, "", "#/join/" + data.code);
      set({ ...data, role: me.role });
      fail("");
    }
    let timer: number | undefined;
    async function start() {
      uid = (await supabase.auth.getSession()).data.session?.user.id || "";
      if (!active) return;
      const { error } = await supabase.rpc("manage_room", {
        p_room: id,
        p_action: "visit",
        p_value: props.name,
      });
      if (!active) return;
      if (error) {
        fail(error.message);
        return;
      }
      refresh.current = read;
      void read();
      timer = window.setInterval(read, 8000);
    }
    void start();
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id]);
  const room = useMemo<Room>(
    () => ({
      room_id: id,
      role: info?.role || "viewer",
      code: info?.code || "",
      epoch: info?.channel_epoch || "",
    }),
    [id, info?.role, info?.code, info?.channel_epoch],
  );
  async function change(action: string, m?: Member) {
    const question =
      action === "rotate"
        ? "Expire all existing invitations?"
        : action === "remove"
          ? "Remove this member and expire all invitations?"
          : "Change this member to " + action + "?";
    if (
      !(await ask(
        action === "rotate"
          ? "Reset invite link?"
          : action === "remove"
            ? "Remove " + (m?.display_name || "member") + "?"
            : "Change permissions?",
        question + " Wait for everyone to finish saving first.",
        action === "rotate"
          ? "Reset link"
          : action === "remove"
            ? "Remove"
            : action === "viewer"
              ? "View only"
              : "Allow editing",
      ))
    )
      return;
    wait(true);
    const { error } = await supabase.rpc("manage_room", {
      p_room: id,
      p_action: action,
      p_target: m?.user_id || null,
    });
    if (error) void notice(error.message, "Could not update room");
    else refresh.current();
    wait(false);
  }
  if (!info)
    return (
      <div className="loading">
        {error || "Checking room access…"}
        <button onClick={props.leave}>Back to home</button>
      </div>
    );
  const host = room.role === "host";
  return (
    <>
      <Editor
        {...props}
        room={room}
        key={room.epoch + room.role}
        toggle={
          <>
            <button
              aria-label="Room settings"
              title="Room settings"
              onClick={() => {
                refresh.current();
                panel.current?.showModal();
              }}
            >
              <Settings2 />
              {room.role === "viewer" ? "View only" : null}
            </button>
            {props.toggle}
          </>
        }
      />
      <dialog className="accessPanel" ref={panel} aria-label="Room settings">
        <div className="row">
          <h2>{info.name}</h2>
          <span className="spacer" />
          <button
            aria-label="Close settings"
            onClick={() => panel.current?.close()}
          >
            <X />
          </button>
        </div>
        <small>
          Room members · {info.room_members.length} including offline members.
          Your role is {room.role}.
        </small>
        {error && <p role="alert">{error}</p>}
        {info.room_members.map((m) => (
          <div className="roster" key={m.user_id}>
            <b>
              {m.display_name || "Member"}
              <span>
                {m.role} · {m.user_id.slice(0, 6)}
              </span>
            </b>
            {host && m.role !== "host" && (
              <>
                <button
                  disabled={busy}
                  onClick={() =>
                    change(m.role === "viewer" ? "editor" : "viewer", m)
                  }
                >
                  {m.role === "viewer" ? "Allow editing" : "View only"}
                </button>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() => change("remove", m)}
                >
                  Remove
                </button>
              </>
            )}
          </div>
        ))}
        {host && (
          <>
            <small>
              Removing someone resets the invitation. Anyone with the new link
              can join as an editor. Role changes reconnect the editor within a
              few seconds.
            </small>
            <button
              className="primary"
              disabled={busy}
              onClick={() => change("rotate")}
            >
              Reset invite link
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
