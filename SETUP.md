# CodeSync 3.6.1 · Branding update

Stop the old server with Control+C. Extract CodeSync-V3-Brand.zip into Downloads.

    cd ~/Downloads/CodeSync-V3-Brand
    cp ../CodeSync-V3-Polish/.env.local .env.local
    npm ci && npm run dev -- --port 5173 --strictPort

If you already added the dashboard foreign key by hand, no new SQL is needed. Otherwise run 004_stars.sql in Supabase SQL Editor once after 003. Do not rerun 001 through 003.

Test sign-in with a disposable guest session. Leave the linking box unchecked for existing accounts. Verify the account switch warning and try Cancel first. Then sign in and test room search, starring, renaming and reopening. Confirm dashboard history persists after refresh.

Open http://localhost:5173/codesync/ in normal and private windows. Use separate accounts or one guest.
1. As host create a room. After saving, exit, open My rooms and try search, star, rename and reopen.
2. Invite the second window. Test chat and editing. Wait for Saved on both sides before changing permissions. Room settings lists offline members too. Display names can be duplicated. Check the short member ID before removing anyone.
3. In Room settings set the second person to View only. Within about eight seconds editing and chat sending should stop. Restore editing and test again.
4. Remove the second member. Test the old invite fails. The new invite grants editor access to anyone who receives it. Removal is not a permanent ban. The same person could also use a different account with a working invitation.
5. Use the dashboard trash icon only on a disposable room. It deletes code and chat permanently. Leaving from the dashboard gives up membership and resets the invite. Exiting the editor keeps membership.

Room access refreshes periodically. Reconnection can discard unsaved edits or console state. Changes do not erase data already received. Existing connections may continue receiving broadcasts until clients reconnect. Use only non-sensitive demo content. Replaying the full update history can be slow for long sessions.

# Setup (Mac)
1. Install Node.js 22 LTS (nodejs.org). In Terminal run `xcode-select --install` for Git.
2. supabase.com: create a free project. In SQL Editor, run `supabase/migrations/001_init.sql` then `supabase/migrations/002_chat.sql` and `supabase/migrations/003_controls.sql` and `supabase/migrations/004_stars.sql` once each on a fresh project. Existing V3 Runner projects need 002, 003 and 004.
3. Authentication > Sign In / Providers: enable anonymous sign-ins. Keep the rate limit on.
4. Realtime > Settings: turn off "Allow public access".
5. In the project folder (VS Code terminal): `cp .env.example .env.local`, fill in the project URL and publishable key, then `npm ci` and `npm run dev`.
6. Open the printed URL in a normal window and a private window. Create a room in one, join in the other.
7. Create a public GitHub repo `codesync`, then:
   `git init && git add . && git commit -m "Collaborative core" && git branch -M main && git remote add origin https://github.com/USERNAME/codesync.git && git push -u origin main`
8. Repo Settings > Secrets and variables > Actions > Variables: add both VITE_ values.
9. Settings > Pages > Source: GitHub Actions. Re-run the workflow. Site: https://USERNAME.github.io/codesync/

The publishable key is visible in the built site; Row Level Security protects the data.

Use http://localhost:5173/codesync/ in the same browser profile as your previous guest. Changing the host, port or profile can give you a different guest session. The deployed site and localhost have separate browser storage.

### Supabase

1. In Authentication → URL Configuration, add these exact Redirect URLs including the final slash. Keep existing URLs.
   - http://localhost:5173/codesync/
   - https://mananrathi.github.io/codesync/
2. Leave anonymous sign-ins enabled. Enable manual identity linking in Authentication settings if guests should be able to keep ownership when connecting a new social identity. This is optional for fresh sign-ins.
3. Under Authentication → Sign In / Providers, open GitHub or Google and copy that project's callback URL. This is different from the two application URLs above. It should end in /auth/v1/callback.
4. Never put a provider secret, personal access token, database password or Supabase secret key in frontend code, a screenshot, GitHub, or a VITE variable.

### GitHub first

1. Visit https://github.com/settings/applications/new while signed into your GitHub account.
2. Use CodeSync as the application name and https://mananrathi.github.io/codesync/ as the Homepage URL.
3. Paste the callback copied from Supabase into Authorization callback URL. Register the OAuth app.
4. Copy the Client ID and generate a client secret. Enter both only in Supabase's GitHub provider settings. Enable the provider and save.
5. Reload CodeSync in a fresh private window, choose Sign in and Continue with GitHub. Verify you return to localhost. Create a test room, leave and reopen it via My rooms. Test Sign out.

### Google second

1. In Google Cloud create or select a project without billing. In Google Auth Platform configure Branding, Audience and contact details. For an external app in testing, add the Google accounts that need to test it under Test users.
2. In Clients create an OAuth client of type Web application. Add http://localhost:5173 and https://mananrathi.github.io under Authorized JavaScript origins. Add the Supabase callback under Authorized redirect URIs. Use only basic identity scopes (openid, email and profile).
3. Enter the client ID and secret in the Supabase Google provider settings, enable and save. Reload and repeat the test in a new private session. Do not release publicly while credentials are limited to test accounts.

### Guest accounts and invitations

Click My rooms after leaving the editor. The optional linking checkbox links a previously unused identity to this guest if manual linking is enabled. It does not merge two accounts. Unchecking it switches to a separate account and can cost you access to guest-only rooms and host rights. Test linking with a disposable room first. Do not switch accounts during an edit in another tab.

My rooms lists up to 100 accessible rooms selected by creation date and sorted by recent visits. Display names are editable and are not verified identities. Rooms have a five-member default limit. Private browser windows generally forget guest identities on close.

Provider references
- https://supabase.com/docs/guides/auth/social-sign-in/auth-github
- https://supabase.com/docs/guides/auth/social-sign-in/auth-google
- https://supabase.com/docs/guides/auth/auth-anonymous
- https://supabase.com/docs/guides/auth/redirect-urls
