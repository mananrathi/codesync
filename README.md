# CodeSync
Code Together. Build Together. By Madhusudhan Rathi (ECE, Shiv Nadar University).

Real-time collaborative editor: React, Monaco, Yjs (CRDT), Supabase, GitHub Pages. Edits are saved as incremental Yjs updates and broadcast over a private Realtime channel. See SETUP.md.

Limitations: no snapshot compaction yet; edits unsaved at tab close can be lost; role changes trigger a reconnect.

## Try it

Open [CodeSync](https://mananrathi.github.io/codesync/), create a room and copy the invitation. Open it in a private window or send it to a collaborator. Choose another display name and join. Both editors should show the same text after the status changes to Saved. Save the invitation to return later.

The shared file supports Python, JavaScript, C, C++ and Java. Download saves the current text with the selected extension. A room supports five guest identities by default. Anyone with the invitation can edit, so keep room links private and avoid sharing credentials in code. The participant list shows connected editing sessions and can take a few seconds to update.

## How edits move between browsers

Monaco renders the file. A Yjs document merges concurrent edits, and Supabase stores batches of changes. Private Realtime broadcasts carry updates and cursor positions. The app replays stored updates to catch up after a missed message. Project credentials for the build are documented in SETUP.md.

## V3 local execution

Run executes a snapshot on the current device only. Input and output stay local. Review shared code before pressing Run. Python uses Pyodide with its bundled standard library. JavaScript uses QuickJS with console.log and readline, without Node or browser APIs. C, C++ and Java are editor only. Language changes sync through the existing Yjs document and clear the local console.

Use npm ci, then npm run dev or npm run build. The predev and prebuild tasks prepare browser engines under public/engines. Do not commit generated engines. The first Python run downloads roughly 14 MB before compression. No paid execution API is involved.

Each run uses a fresh worker created inside a sandboxed iframe without same-origin privileges. Runtime assets are loaded by the parent before execution. The worker inherits restrictions on network access. Only plain output and progress information are used by the console. Runtime startup has a 45 second limit. Execution has a 5 second limit and output is capped at 16,000 characters. These are best-effort controls. A memory-intensive program may still exhaust the browser tab. Avoid sensitive information and untrusted programs. The runner has not been independently security audited.

Review runtime and dependency licenses before public distribution. The master setup guide is for a fresh project. Existing V2 installations can reuse their .env.local and existing schema without rerunning SQL.

## Room chat (V3.3)

Existing CodeSync project owners should run only supabase/migrations/002_chat.sql once in the existing Supabase SQL Editor. New installations require both migrations in order. Reuse the V3 Runner .env.local. Restart with npm ci and npm run dev. The migration adds a separate table, policies and a rate limiter. No new API key or Realtime publication is required.

Anyone who joins the room can read its saved chat, including earlier messages. Display names are user chosen. Messages persist until deleted or their room or sender account is removed. Hosts can delete any room message. Members can delete their own. New chat messages require host or editor permissions. Up to 8 messages per 10 seconds per sender are permitted. The latest 40 messages load on entry. The app refreshes on private room events, reconnect, focus and periodically while visible. A missed broadcast may delay delivery.

Press Enter to send or Shift+Enter for a new line. The code icon formats an entire message as a copyable snippet. Chat never runs pasted snippets. Use the header chat icon to open or collapse the panel.
