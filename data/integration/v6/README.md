# Integration V6 snapshot

This directory combines the original V6 snapshot from data/explore-v6 (38a6a5b) with the Integration SQL overlay. The upstream XZ stream is stored as two parts under 50 MB each. The base snapshot is byte-for-byte upstream. The overlay adds licensed local destination covers, FAQ sources, the additional carrier mapping, hotel names and shared illustrative photos, and the indexes used by Explore.

From the repository root, run:

```sh
python data/integration/v6/restore.py
npm start
```

Use Python 3 with its standard SQLite and LZMA modules. The restore verifies the SHA-256 of the upstream SQLite data before applying changes. It writes a separate local SQLite file and leaves any existing restored file in place. The Node entry point uses the restored V6 database when present. The smaller demo and fixture database is tracked as a gzip archive. Node restores it locally on first use. An explicit `TRAVEL_DB` wins over either default.

### Climate estimates for a restored V6 copy

After running the V6 restore script, run the following command from the repository root to materialize the simulated flight estimates, contrail levels and historical comparison records. This also works for an existing restored copy.

```sh
node scripts/simulated-flight-climate.mjs data/integration/v6/travel-demo-v6.sqlite
```
