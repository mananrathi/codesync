# Setup (Mac)
1. Install Node.js 22 LTS (nodejs.org). In Terminal run `xcode-select --install` for Git.
2. supabase.com: create a free project. In SQL Editor, paste and run `supabase/migrations/001_init.sql`.
3. Authentication > Sign In / Providers: enable anonymous sign-ins. Keep the rate limit on.
4. Realtime > Settings: turn off "Allow public access".
5. In the project folder (VS Code terminal): `cp .env.example .env.local`, fill in the project URL and publishable key, then `npm ci` and `npm run dev`.
6. Open the printed URL in a normal window and a private window. Create a room in one, join in the other.
7. Create a public GitHub repo `codesync`, then:
   `git init && git add . && git commit -m "Collaborative core" && git branch -M main && git remote add origin https://github.com/USERNAME/codesync.git && git push -u origin main`
8. Repo Settings > Secrets and variables > Actions > Variables: add both VITE_ values.
9. Settings > Pages > Source: GitHub Actions. Re-run the workflow. Site: https://USERNAME.github.io/codesync/

The publishable key is visible in the built site; Row Level Security protects the data.
