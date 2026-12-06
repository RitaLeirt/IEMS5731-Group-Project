# Local integration baseline (before implementation)

Current startup and regression commands are in [README.md](README.md). The following records the inputs at commit c0041fc.

- Frontend: copied from the audited local source directory, including the three favicon files. No old Start-preview preview bundle.
- Backend and current roundtrip test: feat/backend-flight-roundtrip at d20f7b6. The Node process still reads JSON.
- SQLite: Explore V3 from GitHub main 1bef040b, staged here as an untouched data source. It is not connected.
- This is a standalone local sandbox without a remote. The original workspaces remain authoritative until integration is reviewed.
- Run the frontend from source: npm.cmd run dev -- --host 127.0.0.1. Backend: node backend/server.mjs. Backend baseline: node --test backend/flight-search.test.mjs.
