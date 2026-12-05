# Explore airline chooser

Keep the observed 360px compact panel, all-airlines switch, alliance group and Clear. Retain demo carrier checkboxes below as scrollable content. Verify default, one or more groups, incompatible carrier, clear, Escape/focus and a new-tab flight search hand-off. Backend is out of scope.

## Verified at 05:00 HKT
- Browser before/after: panel width × height 360×429 → 360×353, radius 12→8px. Original panel 360×353 / 8px. Extra seeded carriers scroll beneath the alliances.
- Oneworld changes the switch to unchecked. Adding Spring produces an explicit empty state. Clear restores unrestricted and the switch. Escape returns focus to Airlines. Selecting Oneworld → Hong Kong → View flights opens a new tab with alliance=oneworld; after reload both result cards are Cathay Pacific. The destination page's Airlines dropdown still lists other carriers; do not count that separate control as passed.
- Production build reached exit code 0. All data and prices in the replica are course fixtures.
