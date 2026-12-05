# Integration V6 snapshot

This directory combines the original V6 snapshot from data/explore-v6 (38a6a5b) with the Integration SQL overlay. The upstream XZ stream is stored as two parts under 50 MB each. The base snapshot is byte-for-byte upstream. The overlay adds licensed local destination covers, FAQ sources, the additional carrier mapping, hotel names and shared illustrative photos, and the indexes used by Explore.

From the repository root, run:

```sh
python data/integration/v6/restore.py
npm start
```

Use Python 3 with its standard SQLite and LZMA modules. The restore verifies the SHA-256 of the upstream SQLite data before applying changes. It writes a separate local SQLite file and leaves any existing restored file in place. The Node entry point uses the restored V6 database when present. The smaller demo and fixture database is tracked as a gzip archive. Node restores it locally on first use. An explicit `TRAVEL_DB` wins over either default.
