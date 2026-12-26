<div align="center">
  <img src="public/mark.svg" width="64" alt="">
  <h1>CodeSync</h1>
  <p>Share a coding room, edit one file together and run your own test cases in the browser.</p>
  <p><a href="https://mananrathi.github.io/codesync/"><strong>Open CodeSync</strong></a> · <a href="#run-locally">Local setup</a> · <a href="https://mananrathi.github.io/codesync/privacy.html">Privacy</a> · <a href="https://mananrathi.github.io/codesync/terms.html">Terms</a></p>
</div>

## Try it in two windows

1. Open [CodeSync](https://mananrathi.github.io/codesync/), choose **Create room** and enter your name. A guest session works.
2. Click **Invite** and open the link in a private window. Join as a second person.
3. In the first window, choose Python and paste this voltage divider example.

```python
def output_voltage(v_in, r1, r2):
    return v_in * r2 / (r1 + r2)

print(f"{output_voltage(9, 1000, 2000):.2f} V")
```

4. Click **Run** in the first window. You should see `6.00 V`. In the second window, change `2000` to `1000` and run it there. You should see `4.50 V`. Both editors share the change. Each console shows its own last run.
5. Wait for **Saved**, then switch the second person to **View only** in the host’s room settings. After reconnecting, the viewer can follow edits and read chat.

## What you can do

| Feature | Behaviour |
| --- | --- |
| Shared editor | Live cursors, syntax highlighting and a shared language selection for Python, JavaScript, C, C++ and Java |
| Browser console | Run Python with Pyodide and JavaScript with QuickJS. C, C++ and Java support editing and download only. |
| Room chat | Send messages and copyable code snippets. Members can read earlier messages. |
| Dashboard | Search, star and reopen rooms. Filter by rooms you created or joined. |
| Accounts | Join as a guest or sign in with GitHub or Google. Clearing browser storage can disconnect a guest from their rooms. |
| Host controls | Rename or delete a room, change permissions, remove a member or reset an invitation. |

## How collaboration works

[Monaco](src/Editor.tsx) renders the editor. Yjs merges edits from different browsers, so two people can type at the same time. The [collaboration provider](src/collaboration/provider.ts) batches changes for storage in Supabase Postgres and uses private Realtime channels to notify peers. Clients periodically replay stored updates to recover missed edits.

[Database policies](supabase/migrations/) check membership and enforce write permissions. Removing a member changes both the invitation and the Realtime channel. Resetting an invitation alone leaves existing memberships intact. Anyone with a current link can join as an editor while space remains, so share links privately.

[Run](src/execute.ts) takes a snapshot of the shared file and executes it in a fresh worker inside a sandboxed iframe. Console input and output stay local. The execution timeout is five seconds after startup, and output is capped at 16,000 characters. Review shared code before running it. Resource limits are best effort, and a memory-heavy program can still crash a tab.

## Run locally

Use Node.js 22, npm and a Supabase project.

```bash
git clone https://github.com/mananrathi/codesync.git
cd codesync
npm ci
cp .env.example .env.local
```

1. In a **fresh** Supabase project, run the [SQL migrations](supabase/migrations/) once each in order, 001 through 004. For existing projects, apply only missing migrations.
2. Enable anonymous sign-ins and disable public Realtime access. See [SETUP.md](SETUP.md) for optional Google and GitHub sign-in.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Keep private credentials and service-role keys out of the frontend.
4. Run `npm run dev` and open [localhost:5173/codesync/](http://localhost:5173/codesync/). Run `npm run build` to type-check and produce the deployment files.

The [GitHub Actions workflow](.github/workflows/deploy.yml) builds and publishes to GitHub Pages on pushes to main. It reads the same two Vite settings from repository variables.

## Current limits

Each room has one shared file and five members by default, including offline members. Long sessions can take longer to reopen because the editor replays the update history. Wait for **Saved** before leaving or changing roles, and download important work.

---

Built by **Madhusudhan Rathi** · Electrical and Computer Engineering · Shiv Nadar University
