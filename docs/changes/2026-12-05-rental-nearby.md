# 短租详情的附近地点

**当前状态**　桌面标签、旧 Location 链接与关闭返回通过。浏览器 Back、完整视觉和交接边界待复测。

## 问题与目标

短租房源的 Nearby places 应和地图一起显示在 Overview。旧 `tab=Location` 链接仍应可用。从筛选后的列表进入房源，再关闭详情时，应回到原查询。

**范围**　短租列表和详情标签、旧链接与返回路径，以及模拟供应商边界。

## 验收

| 入口与初始状态 | 操作与预期 | 实际结果及证据 | 结论 |
| --- | --- | --- | --- |
| Rentals，Guest rating 4.0+ | 点击 View details，依序显示 Overview、Prices、Reviews、Photos、About；Overview 显示 Nearby places 和地图 | 12 月 5 日 04:00，Chromium 在 Vite 上断言顺序和地图可见；07:00 重跑主路径。[04:00](../qa/2026-12-05-contract-flow-evidence.md) · [07:00](../qa/2026-12-05-final-review.md) | 通过 |
| Overview 选中，原查询带 4.0+ | ArrowRight 选中 Prices，再打开其余标签，Close 返回完全相同的列表 URL | 04:00 检查 Prices 的 `aria-selected=true` 及返回 URL；07:00 复测标签、键盘和关闭。[走查](../qa/2026-12-05-final-review.md) | 通过 |
| 旧详情 URL 带 `tab=Location` | 默认显示 Overview，并把 Nearby places 滚入视口 | 04:00 实测该标题位于视口内，顶部 95 px，视口高 709 px。[旧链接复测](../qa/2026-12-05-contract-flow-evidence.md) | 通过 |
| 从筛选列表进入详情；报价已显示 | 浏览器 Back 应保留查询；供应商入口应留在模拟交接范围 | 当前 spec 的回归只断言了 Close。供应商交接有早轮样例，当前版本没有外部请求方面的独立证据。[前轮](../qa/travel-ui-review.md) | 未测 |
| 原站与本地 Overview | 对照附近地点和地图的结构 | 确认附近地点归属一致；样本房源不同，概览卡、照片和地图细节仍有差异。[走查](../qa/2026-12-05-final-review.md) | 部分验证 |

## 实际改动

把附近地点从独立标签移到 Overview，保留旧 Location 入口的定位并沿用原查询。04:00 的 `npm.cmd run build` 已通过。

## 遗留项

- 补浏览器 Back、模拟交接边界和同视口组件对照。
