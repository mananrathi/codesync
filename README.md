# CodeSync
Code Together. Build Together. By Madhusudhan Rathi (ECE, Shiv Nadar University).

Real-time collaborative editor: React, Monaco, Yjs (CRDT), Supabase, GitHub Pages. Edits are saved as incremental Yjs updates and broadcast over a private Realtime channel. See SETUP.md.

Limitations: no snapshot compaction yet; edits unsaved at tab close can be lost; role changes need a reconnect.
