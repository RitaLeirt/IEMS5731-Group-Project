# Rental details: nearby places

**Status:** Implemented; browser regression pending.

**Target:** Match the observed original hierarchy: Overview, Prices, Reviews, Photos, About; nearby places live in Overview, not a separate tab.

**Acceptance:** Rental list → View details exposes five tabs in order. Overview and a legacy tab=Location link both expose Nearby places with its map. A close or back restores the existing listing and its query. No provider is contacted.

**Regression passed 04:00 HKT:** `npm.cmd run build`; independent Chromium browser on current Vite. Select guest rating 4.0+, click View details; assert tab text sequence exactly Overview, Prices, Reviews, Photos, About. Assert Nearby places heading and map visible in Overview. ArrowRight selects Prices (`aria-selected=true`); click Reviews, Photos and About. Close and assert exact original filtered URL. Open the same detail URL with `tab=Location`; assert Overview selected and Nearby places heading intersects viewport (top 95px in 709px viewport). Whole visual acceptance remains open: original property uses different public demo content and has richer overview cards.
