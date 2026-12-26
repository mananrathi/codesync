import * as Y from "yjs";
import {
  Awareness,
  encodeAwarenessUpdate,
  applyAwarenessUpdate,
} from "y-protocols/awareness";
import { supabase } from "../supabase";
const enc = (u: Uint8Array) =>
  btoa(Array.from(u, (b) => String.fromCharCode(b)).join(""));
const dec = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function connect(
  room: string,
  canEdit: boolean,
  onStatus: (s: string) => void,
  onChat: () => void,
  epoch = "",
) {
  const doc = new Y.Doc(),
    awareness = new Awareness(doc);
  let pending: Uint8Array[] = [],
    saving = false,
    last = 0;
  const channel = supabase.channel(
    "room:" + room + (epoch ? ":" + epoch : ""),
    {
      config: { private: true },
    },
  );
  const send = (event: string, u: Uint8Array) =>
    canEdit &&
    channel.send({ type: "broadcast", event, payload: { u: enc(u) } });
  // Reading rows is idempotent in Yjs, so this also recovers anything missed while offline.
  async function load() {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("document_updates")
        .select("id,data")
        .eq("room_id", room)
        .gt("id", last)
        .order("id")
        .range(from, from + 999);
      if (error) return onStatus("Sync failed");
      data.forEach((r) => Y.applyUpdate(doc, dec(r.data), "remote"));
      if (data.length < 1000) break;
    }
    onStatus(pending.length ? "Unsaved changes" : "Saved");
  }
  async function flush() {
    if (saving || !pending.length) return;
    saving = true;
    const batch = Y.mergeUpdates(pending),
      n = pending.length;
    const { error } = await supabase
      .from("document_updates")
      .insert({ room_id: room, data: enc(batch) });
    if (!error) {
      pending = pending.slice(n);
      send("doc", epoch ? new Uint8Array() : batch);
    }
    saving = false;
    onStatus(error ? "Unsaved changes" : pending.length ? "Saving" : "Saved");
  }
  doc.on("update", (u, origin) => {
    if (origin !== "remote" && canEdit) {
      pending.push(u);
      onStatus("Unsaved changes");
    }
  });
  awareness.on("update", ({ added, updated, removed }: any, origin: any) => {
    if (origin !== "remote")
      send(
        "cursor",
        encodeAwarenessUpdate(awareness, [...added, ...updated, ...removed]),
      );
  });
  const announce = () =>
    send("cursor", encodeAwarenessUpdate(awareness, [doc.clientID]));
  channel
    .on("broadcast", { event: "hello" }, announce)
    .on("broadcast", { event: "chat" }, onChat)
    .on("broadcast", { event: "doc" }, ({ payload }) =>
      epoch ? void load() : Y.applyUpdate(doc, dec(payload.u), "remote"),
    )
    .on("broadcast", { event: "cursor" }, ({ payload }) =>
      applyAwarenessUpdate(awareness, dec(payload.u), "remote"),
    );
  supabase.realtime.setAuth().then(() =>
    channel.subscribe((s) => {
      if (s === "SUBSCRIBED") {
        load();
        onChat();
        announce();
        if (canEdit)
          void channel.send({ type: "broadcast", event: "hello", payload: {} });
      } else onStatus("Reconnecting");
    }),
  );
  const timer = setInterval(flush, 600);
  // Periodic catch-up covers dropped broadcasts.
  const catchUp = setInterval(load, 15000);
  return {
    doc,
    awareness,
    notifyChat: () =>
      channel.send({
        type: "broadcast",
        event: "chat",
        payload: { changed: true },
      }),
    destroy() {
      flush();
      clearInterval(timer);
      clearInterval(catchUp);
      awareness.destroy();
      supabase.removeChannel(channel);
    },
  };
}
