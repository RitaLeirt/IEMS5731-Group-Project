# 5731 夜间走查交接 · 2026-12-05 07:00 HKT

对象：本机当前源码的 Vite :5742，不是 :5740 的静态预览或 GitHub main。此前修前／修后截图保留在本目录。07:00 使用新标签和真实点击、键盘及 DOM 验证，1494px 桌面视口。原站和本地航线样本不同，本轮数字只验证结构或实际交互，不用于整体视觉打分。

| 路径 | 已复测的行为与可重复断言 | 尚未通过／确认 |
|---|---|---|
| Travel → Flights | 浏览器开本地根地址，出现 Find flights；前轮原站 /travel 最终重定向至 Flights。 | 原站热门目的地跳到同站独立城市落地页，本地尚无等价页。Flight Deals 独立页面未确认。 |
| Flights 首页 → 结果 → 工具／行程 | 实点原站 Chicago→Los Angeles 推荐，结果打开 Date grid；DOM 显示去／返两个维度、有 Price graph 切换。独立本地标签点 Search，价表也有两维。关闭价表，展开 Flight details 有 expanded，点 Select 两次依次到返程和行程。浏览器重载保留 out/back；按 Enter 展开报价、焦点仍在 toggle。行程报价区宽 1024px，标题 20px。 | 多城市全路径和全部筛选/空态未穷举。日期价格/行程总价仍是本地示例逻辑，尚不符合真实 API 契约。 |
| Explore → 城市详情 → Flights | 05:00 测得联盟面板 360×353px、圆角 8px，与原站抽测同尺寸。06:00 重跑 Oneworld→Hong Kong→View flights 新标签，条件按 URL 传入、只有 CX；Clear 后恢复其他承运人，刷新不恢复被清条件。 | 出发地／人数仍未进入查询；城市面板各页签和所有地图状态未穷举。此段为早轮证据，07:00 未全量重跑。 |
| Hotels → 独立酒店 → Photos | 新标签点 Hotels，4+ 从 6 个结果到 3 个；点 the Arca 进去有 6 个标签、32px 标题；点 View photos 再放大打开对话框，关闭后焦点回 Enlarge property illustration；浏览器返回仍是 4+。 | 原站附近地点分类、地图细节、相册分组、评论主题更丰富。本地单图仅演示素材，外部供应商未访问。 |
| Rentals → 详情 → 页签／关闭 | 本地实际点 View details；Overview 有 Nearby places，标签依序为 Overview/Prices/Reviews/Photos/About。ArrowRight 到 Prices，DOM aria-selected=true；点击 Close rental details 返回同一列表 URL。此前验证过过滤保留与旧 Location 链接。 | 原站与本地照片和内容不同，价格/评论视觉未齐。未覆盖所有筛选、地图与异常态。 |

## 后端可以开始，不等视觉收尾

按 [契约入口](../contracts/README.md) → [字段与存储](../contracts/02-data-model.md) → [HTTP 定义](../contracts/03-api-contract.md) → [共同样例](../contracts/04-integration-cases.md) 执行。优先地点联想、固定日期航班、去返程配对与完整报价 ID；Explore 和住宿查询可平行。日期、旅客、币种和筛选用契约字段，旧前端别名由 adapter 转换。现有 Mock 不能作为价格、排序或币种口径的最终来源。没有后端／数据库进程或目录可供本轮联调，契约核对与 HTTP/数据库通过是不同结论。

本轮统一住宿排序规则：四个列出的排序值都有效，默认 relevance 按稳定 ID，其他按其字段且缺值置后，平局 ID 升序。H04 给出最小边界用例。修订为课程设计，不推断 Google 算法。

**结论：**这批可重复用例实测通过，不等于所有页面或视觉验收通过。二、三级路径未覆盖完整，不能判定 90% 视觉或 100% 完整。没有修改后端、推送或部署。


## 本轮新增修复：比价日期弹窗
1494px 桌面视口，原站卡片 1024px、圆角 8px、网格 944px。本地修前卡片 940px、圆角 16px、网格约 891px；修后分别为 1024px、8px、944px。用新标签从 Flights 开始，键盘切换 Price graph 再回日期网格，实选 1 月 8–14 日，确认 aria-pressed、弹窗关闭、结果页日期更新。卡片仍比原站高约 47px，不算整页视觉通过。变更留在本机。