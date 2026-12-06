# 航班行程确认与报价展开

**当前状态**　往返选择及刷新已复测。额外报价开关、本轮供应商交接和展开态视觉待补。

## 问题与目标

选完去、返程后进入行程确认。所选航段与报价分区，额外选项可展开、收起，继续操作进入模拟供应商交接。

**范围**　往返确认页及演示报价，不涉及真实购买。完整报价金额见[往返契约 spec](2026-12-05-flight-roundtrip-contract.md)。

## 验收

| 入口与初始状态 | 操作与预期 | 实际结果及证据 | 结论 |
| --- | --- | --- | --- |
| Flights 搜索结果 | 选去、返程，再刷新，应显示同一行程 | 12 月 5 日 07:00，桌面 Vite 实点到行程确认，重载后 URL 保留 `out/back`。前轮另测 Change return 回返程页并保留去程。[走查](../qa/2026-12-05-final-review.md) · [改返程](../qa/2026-12-05-contract-flow-evidence.md) | 通过 |
| 行程页默认报价 | 初始两条，点 2 more booking options 显示四条，收起恢复两条，URL 和选择不变 | 源码中有两组卡片及 `hidden`、`aria-expanded`，原站有点击展开记录，本地缺完整断言。[原站实点](../qa/2026-12-05-contract-flow-evidence.md) | 未测 |
| 行程页报价卡 | Continue 应进入模拟供应商提示，Esc 关闭 | [前轮桌面](../qa/travel-ui-review.md)实点过弹窗和 Esc；07:00 只复测到报价显示 | 部分验证 |
| 桌面行程页 | 对照航段和报价区位置、尺寸及展开态 | 07:00 本地报价区宽 1024 px、标题 20 px；可确认上下结构，展开态缺逐组件对照。[实测](../qa/2026-12-05-final-review.md) · [原站](../qa/itinerary-current-reference.jpg) · [本地前轮](../qa/itinerary-current-after.jpg) | 部分验证 |

## 实际改动

将所选航段和 Booking options 上下排布，航段可单独展开。模拟报价默认两张，另两张由独立按钮控制并暴露展开状态。

## 遗留项

- 补测额外选项展开、收起、数量与 URL；复跑模拟供应商交接和 Esc；对照展开态。

## Booking summary update, 2026-12-06

Compare nonstop and connecting round trips, expand a selected leg, compare fare rules by provider, and inspect more sellers. Preserve the selected itinerary on refresh, currency changes and return reselection. Show historical totals only when available, with explicit simulated provenance. Continue opens the chosen provider and fare in the local demonstration.

Playwright with the SQLite demo completed outbound selection, return selection, leg expansion, fare selection, provider disclosure, sharing, tracking, reload and return reselection on PVG–HKG (USD 156), PVG–TPE (USD 112.18) and PVG–NRT (USD 219.87). At 390 px the document fits without horizontal overflow. [Desktop capture](../qa/flight-booking-summary-desktop.jpg) and [mobile capture](../qa/flight-booking-summary-mobile.jpg).

The USD 360 fixture deep link retains its selection on reload and rejects a different passenger count. The older A03 Explore test expects the quoted card itself to open the summary. The shared search entry currently opens the outbound list, so that separate entrance expectation did not pass. Browser verification on the already running 5204 instance loaded the new front end but its existing Node process could not serve the new booking-options endpoint.

## Booking layout review, 2026-12-06

Chromium with the SQLite demo was used to compare the same Shanghai to Hong Kong itinerary at 1606, 768 and 390 CSS pixels. At 390 px, the provider fare section decreased from 900 to 423 px, and the first alternate seller moved from y=1616 to y=1006. At 768 px, all three fares share a horizontally scrollable comparison row. At 1606 px, the three Continue buttons share a baseline. The layout also fits at 320 px without document overflow.

The mobile review selected Economy Light, Economy Standard and Economy Flex individually, checked the provider dialog for each selection, and dismissed each with Escape. Checked flight expansion, provider collapse and reopen, and chart point focus at both ends. Currency ticks and the selected date and price are visible in both full-page captures. The second visual review identified a split city name on mobile. The final capture keeps Hong Kong together, verified using the rendered text bounds. The 5204 preview still lacks the newer booking-options endpoint. The 5202 service started, but the separate desktop Chrome session timed out reaching it. Full-data verification used the repository's browser transport.
