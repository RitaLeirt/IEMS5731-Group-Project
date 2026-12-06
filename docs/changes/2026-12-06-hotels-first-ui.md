# Hotels 结果页高保真复刻（补记）

## 当前状态

前端实现与二轮细节修正已完成，并在本地 1106×653 视口完成视觉与交互走查。基于 `release/demo-20261206` 新建 `hotels-first-ui` 分支，已推送到远端（提交 `ddcdd0f`）。

## 问题、目标和范围

- 现有 `/hotels` 左侧是表单式筛选，右侧地图占比与 Google Hotels 结果页不一致。
- 目标为按用户提供的参考图复刻酒店结果页：顶部搜索/日期/人数、筛选标签、Track prices、Sponsored 横向卡片、酒店结果列表、右侧地图浮层，以及搜索联想、日历、人数、筛选弹层的真实交互。
- **仅修改前端**。`git diff release/demo-20261206 -- src backend data shared scripts package.json vite.config.ts` 只包含 `src/components/Header.tsx` 与 `src/pages/Hotels.tsx` 两个已跟踪文件；新增前端文件为 untracked。`backend/`、`data/`、`shared/`、`scripts/` 与接口契约均未改动。
- 酒店列表仍请求 `/api/v1/stays/search`，筛选项仍请求 `/api/v1/filters/hotels`，目的地解析仍请求 `/api/v1/places`；地图继续复用现有合规 basemap，不引入新的地图服务。
- 酒店详情 `/hotels/:id` 保持原行为。
- 页面统一以美元结算，URL 中 `currency=USD` 会自动补齐。

## 验收条件与结果

| 编号 | 入口与操作 | 预期 | 结果 | 证据 |
| --- | --- | --- | --- | --- |
| V1 | 1106×653 打开 `/hotels?destination=HKG&...&minRating=4&q=hk` | Google 风格导航；右上角只有网格与蓝色人物头像；筛选 chip 为方形；价格以 US$ 显示 | 通过 | `docs/qa/hotels-first-ui-preview.png`；Playwright：header actions=2，chips=12 |
| V2 | 搜索框输入 `hk` | 出现 Based on your recent activity 联想；床图标行检索酒店，飞机图标行跳转航班 | 通过 | `docs/qa/hotels-first-ui-search.png`；Playwright：10 条联想，其中 7 个飞机图标；点击 `hk to tpe` 后跳到 `/flights/results`；点击 `hk hotels` 后 `q=hk hotels`、`cityId=hong-kong` |
| V3 | 点击日期框 | 原位置展开双月日历；只选 check-in 时 check-out 为空且 Done 禁用；选完整区间后 Done 生效；左右箭头按天调整 | 通过 | `docs/qa/hotels-first-ui-calendar.png`；Playwright：2 个月、62 天；区间选择后 URL 更新为 `2026-12-15` / `2026-12-22`；右箭头使 `Thu 17 Dec` → `Fri 18 Dec` |
| V4 | 点击人数框 | Adults / Children 草稿态；+/- 不改 URL；Children=1 出现 Age of child 1，默认 12 且可滚动选择；Cancel 不生效，Done 才写回 | 通过 | `docs/qa/hotels-first-ui-guests.png`；Playwright：Cancel 前后 children 均为 null，Done 后 children=1、展示人数 2 |
| V5 | 点击筛选 chip | rating / price / hotel class / spa / property type / offers / amenities / brands / sort 均弹出对应面板 | 通过 | `docs/qa/hotels-first-ui-filter.png`；Playwright：rating 面板 4 段、price 面板 2 个滑块、property type 9 个复选框 |
| V6 | 点击 Track prices 后的 i | 出现提示 “Receive email updates about area price changes for these filters and dates” | 通过 | Playwright：tooltip 文案完全匹配 |
| V7 | 悬停 Sponsored 区域 | 右侧圆形箭头出现；点击后卡片横向滚动 | 通过 | Playwright：悬停后 arrow opacity=1；点击后 `scrollLeft=396` |
| V8 | 查看普通结果卡 | 图片左上角收藏按钮、标题与价格同排、评分星标与点评数、两列设施图标、View prices 按钮 | 通过 | 预览截图；Playwright：结果卡渲染正常 |
| V9 | 运行 `npm run build -- --outDir dist5` | TypeScript 与 Vite 构建通过 | 通过 | 构建日志显示 `✓ built in 16.51s`；默认 `dist` 因沙箱批量删除保护未清空，改用新输出目录验证 |
| V10 | 点击 All filters | 展开完整筛选面板，含 Sort by / Price / Property type / Offers / Guest rating / Hotel class / Amenities / Sustainability / Brands；右侧可向下滚动，顶部 Filters 与底部结果数/Clear all 固定 | 通过 | `docs/qa/hotels-first-ui-allfilters-top.png`、`docs/qa/hotels-first-ui-allfilters-bottom.png`；Playwright：9 个分区，scrollHeight=3165 > clientHeight=471，X 可关闭 |

## 实际改动与取舍

- 新增 `src/pages/HotelResults.tsx`、`src/pages/hotel-results.css`。
- 新增交互组件：
  - `src/components/hotel/HotelSearchField.tsx`
  - `src/components/hotel/HotelDatePicker.tsx`
  - `src/components/hotel/HotelGuestPicker.tsx`
  - `src/components/hotel/HotelFilterBar.tsx`
  - `src/components/hotel/HotelAllFilters.tsx`
- `src/pages/Hotels.tsx` 改为渲染 `HotelResults`。
- `src/components/Header.tsx` 仅在 `/hotels` 列表页使用 Google 风格 wordmark、Holiday rentals 文案、网格+蓝色头像；其他路由保持 FlightDemo 品牌。
- 搜索联想点击酒店行会解析目的地并写回 `cityId`；点击航班行会携带日期与人数跳转到 `/flights/results`。
- 日期与人数均采用“草稿态 + Done 写回”，只有点击 Done 才更新 URL 与结果；左右箭头按天即时调整。
- Offers、Brands、Eco-certified、Special offers 等尚未有后端契约的筛选项只写 URL 状态，不伪造价格过滤。
- 目标参考图显示 `794 results`，当前演示库只返回样例数据，因此结果数按真实接口显示。
- 地图价格气泡复用 `TravelMap` 的合规底图与示例标记；外部地形瓦片不可用时回退到全球概览，属既有地图依赖行为。

## 推送状态与待补

- 已推送到远端 `hotels-first-ui` 分支（提交 `ddcdd0f`），与 `release/demo-20261206` 的差异仅含前端源码与验收文档/截图；`backend/`、`data/`、`shared/`、`scripts/`、`package.json` 均无改动。
- 若需要严格的 Google Maps 底图样式，应先确认地图数据合规方案；当前实现不引入 Google Maps 或其他未授权底图。
