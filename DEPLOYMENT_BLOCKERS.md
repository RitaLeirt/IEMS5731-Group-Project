# Deployment blockers

The frontend source has been generated from the PRD, but three external operations are currently blocked in this environment:

1. **GitHub push** — the connected GitHub integration can read repositories but returns `403 Resource not accessible by integration` when creating a tree or repository. To continue, either grant the integration repository write permission, or provide a personal access token with `repo` scope, or create/push manually from this folder.
2. **Vercel deploy** — no Vercel CLI or `VERCEL_TOKEN` is available in this session. Provide a Vercel token with deploy permission, or import the repository in the Vercel dashboard.
3. **Local build verification** — the shell environment currently fails before commands run with `sandbox-exec: data object length 65639 exceeds maximum (65535)`, so `npm install` / `npm run build` could not be executed here.

## Recommended next steps

- In GitHub: Settings → Applications → WorkBuddy connector → grant repository write access, or use a PAT.
- Push this folder to `RitaLeirt/IEMS5731-Group-Project` under `frontend/` (the repo already has `backend/`, `docs/`, `frontend/`).
- In Vercel: Import the GitHub repo, set Root Directory to `frontend`, Framework to Vite, then deploy.
- Add all group members as GitHub collaborators; Vercel team members can then access the project if the repo is in a Vercel Team.

## Collaboration answer

Vercel deployment itself does not automatically synchronize teammates' code edits. GitHub is the source of truth:
- add peers as collaborators to the GitHub repo;
- use branches + pull requests;
- connect Vercel to the repo so merges to `main` deploy automatically.
