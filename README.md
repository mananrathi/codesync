# CodeSync
Code Together. Build Together. By Madhusudhan Rathi (ECE, Shiv Nadar University).

Real-time collaborative editor: React, Monaco, Yjs (CRDT), Supabase, GitHub Pages. Edits are saved as incremental Yjs updates and broadcast over a private Realtime channel. See SETUP.md.

Limitations: no snapshot compaction yet; edits unsaved at tab close can be lost; role changes need a reconnect.

## Try it

Open [CodeSync](https://mananrathi.github.io/codesync/), create a room and copy the invitation. Open it in a private window or send it to a collaborator. Choose another display name and join. Both editors should show the same text after the status changes to Saved. Save the invitation to return later.

The shared file is a Python text editor. Use Download to save main.py locally. CodeSync does not execute the code. A room supports five guest identities by default. Anyone with the invitation can edit, so keep room links private and avoid sharing credentials in code. The participant list shows connected editing sessions and can take a few seconds to update.

## How edits move between browsers

Monaco renders the file. A Yjs document merges concurrent edits, and Supabase stores batches of changes. Private Realtime broadcasts carry updates and cursor positions. The app replays stored updates to catch up after a missed message. Project credentials for the build are documented in SETUP.md.
