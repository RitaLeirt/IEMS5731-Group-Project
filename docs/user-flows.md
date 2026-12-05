# 页面与用户路径

## 2026-12-04 桌面浏览器走查结果

英文、USD、芝加哥出发、1 人经济舱，代表目的地 Dallas，往返日期 2027-01-07 至 01-13。下表优先于后文早期规划中的待核实判断。重复城市、航班、酒店与供应商按入口类型抽样。外部交付在供应商入口收口。

| 从哪里操作 | 实际落点和页面内容 | 前端验收重点 |
|---|---|---|
| Explore 列表点 Dallas | 同页详情有 Flights from Chicago、Stays、When to visit。最初 View flights 与 View hotels 均禁用，数据加载后出现标注新标签的链接。 | 区分加载中、成功与真正无数据。 |
| Dallas → View flights | 沿链接抵达芝加哥至 Dallas 往返去程列表，日期与原选择一致。详情中也列出三条航司报价链接，逐条落点未核对。 | 结果页继承条件；列表提供独立的详情展开和报价选择入口。 |
| Date grid → Price graph → Cancel | 结果页上的 Price insights 对话框，Dates 和 Price graph 两个 tab；Cancel 回到结果列表。 | 组件可共享弹层，内部内容与选中 tab 必须区分。 |
| 选 Frontier 去程 → 点返程 Flight details → 选 American 返程 | 去程选择后进入 Top returning flights，方向反转；展开后显示腿部空间、机上设施、Select flight。选定返程后进入 Itinerary summary。 | 往返有两次选择，展开详情与选择报价是两个动作。 |
| Itinerary summary | Selected flights、Track prices、Booking options、Price insights。样例有四种票价等级，各自有价格及 Continue to book with American。 | 站内做到行程和票价选择；以供应商 Continue 为项目终点。 |
| Dallas → Stays → Hotels → View hotels | 酒店汇总链接带新标签标识。落地页有 Sponsored、普通结果、点评和 View prices。Explore 显示的汇总数量与酒店结果页数量不同，原因未核实。 | 入口展示数量与结果总数应各自有明确来源。 |
| Sheraton Dallas Hotel by the Galleria → View prices | 直接打开该酒店详情的 Prices。提供 Overview、Prices、Reviews、Photos、About，逐一打开过；Prices 展示 Featured options、All options、房型和多个供应商 Visit site。 | 进入详情时携带选中的标签；列表的评分链接另有入口，落点未逐一验证。 |
| Stays → Vacation rentals → View properties | 单选切换后异步加载房源；链接进入 Dallas 民宿结果列表。列表展示容量、卧室、浴室、设施与 View details。 | 民宿与酒店共享目的地和日期，但字段和跳转入口不同。 |
| Cozy Rustic Condo → View details → Prices | 默认 Overview，含 Nearby places、照片、About、附近民宿和 FAQ。主导航有五个标签；实测 Prices 出现 Booking options 与计价控件。可见 Vrbo 和房源官网入口。 | 民宿详情的默认标签与酒店 View prices 的落点不同；总价、每晚价须明示。 |
| Explore 主菜单 | 实测 Flight Deals → /travel/flights/deals；Tracked flight prices → /travel/flights/saves（空状态）；Flights settings → /travel/flights/settings（邮件订阅开关）。 | 这些是独立站内辅助页；与核心机票、住宿路径分开决定深度。 |

其余可见入口包括顶部 Flights、Hotels、Vacation rentals，主菜单语言、币种、地区、Feedback、Help，酒店评分、关联住宿、地图及页脚链接。本轮未逐一验证这些入口的全部落点。单程选择菜单确实含 One way 和 Multi-city；切换时浏览器操作超时，未验证单程选完后的落点、多程、移动端、所有返回状态或供应商外部页面。酒店和民宿汇总、详情链接按其可见 href 打开核实目标；新标签标识来自原站，未把程序打开链接的方式计作原生标签行为的验证。

以 Google Travel Explore 为观察入口。基线为 GitHub main 的 0a653e4。下表描述已知范围与证据，页面数量以实际独立页面核算。路由存在只说明代码定义了入口。

| 用户从哪里出发、做什么 | 参考体验或 PRD 目标 | 基线代码与证据 |
|---|---|---|
| 进入 Explore，浏览城市 | 原站 Chicago 出发的桌面会话实见目的地卡片、价格气泡、往返、乘客、舱位、日期和筛选器 | /explore。Explore.tsx 静态检查：列表、地图共用样例，多个筛选按钮无处理函数。根路径默认进入 /flights。 |
| 点城市，查看详情，返回 | 原站点 Miami 后留在 Explore，上下呈现 Flights、Stays、When to visit，有返回入口。返回后保留哪些状态待实测。 | 同一路由内使用 selected 切换详情；三个内容区目前以 Tab 切换。 |
| 详情 → View flights | 原站见到该按钮，当次为禁用。PRD 要求带出发地、目的地、日期、乘客和舱位跳转。最终落点及返回行为待补测。 | Explore 详情缺少对应入口。/flights/results 已存在，但 SearchResults.tsx 固定查询 PVG → HKG。 |
| Flights 首页 → 提交搜索 → 结果 → 展开航班 | PRD P1、P2、P3。需补原站从输入至展开的录屏。 | /flights → /flights/results，航班详情在结果行展开。SearchForm 与 App 的回调参数形状不一致。 |
| 结果 → 日期工具 → 修改日期 → 返回 | PRD P4，区分日期选择、Date grid、Price graph；是否同页或弹层待复测。 | 两个工具入口均指向 /calendar，应用后回到 /flights/results。跨月与日期回写待验。 |
| 目的地详情 → Stays → 酒店或民宿 | 原站 Miami 详情实见住宿链接及新标签页提示；深入住宿流程待核实。 | /hotels 与 /vacation-rentals 是独立路由。Explore 详情目前只显示住宿摘要。 |
| 民宿列表 → View details → 关闭 | PRD 民宿详情。原站导航方式待核实。 | /vacation-rentals/:id 提供详情，关闭链接返回列表。 |
| 全局导航 → Settings 或币种选择 | 设置页、全局弹层分别记录；原站具体入口随上下文可能不同。 | /settings；币种由 App 的弹层控制。切换后的跨页金额需核对。 |

## 站内深度与排查方法（规划）

本轮覆盖从 Explore 发起的旅行比较与选择。相同 Google Travel 流程在新标签页打开也算站内。外部航司、酒店或预订平台以入口和演示提示收口。页脚政策、账户等独立产品另行定范围。

| 路径 | 计划终点与 PRD 依据 |
|---|---|
| Explore → 目的地 → View flights → 航班结果 → 展开/选择 | §4.4、§7 定义带条件跳转和站内模拟确认。若原站还需选择返程或比较供应商报价，应先实测，再决定如何覆盖站内步骤。 |
| 目的地 → Stays → Hotels → 详情 | §4.4 概述至占位，§22.1 允许酒店复用详情骨架；按本轮偏好规划实际酒店详情，栏目以原站实测为准。 |
| 目的地 → Stays → Vacation rentals → 房源详情 | §22 已细化 Overview、Prices、Reviews、Photos、About 和相似房源切换。Visit site 到演示提示为止。 |

浏览器排查按不同界面状态建立待查队列。从同一组语言、设备宽度、旅客和日期起步，先覆盖主线，再盘点每个状态下的链接、按钮、标签、弹层、地图气泡和滚动后出现的入口。对照可访问性树与截图检查地图或悬浮控件；打开菜单后继续登记新出现的选项。

同模板的城市、报价和房源抽代表项并换一项复验。直飞与中转、单程与往返、有无数据等改变界面结构的情形分别验证。高关联组合优先测筛选与地图、改期与结果、详情与返回。每次记录动作、前后状态、URL 或新标签、带过去的条件和证据。页面结构、选中项及返回上下文一起判断状态；实时价格变化不单独计页。

本轮结束时，列出观察到的入口及其结论（已验证、同类抽样、受阻或外部终点）。禁用按钮、加载失败和仅由 PRD 推测的路径列为待查。该记录说明限定场景的覆盖情况，不能证明动态网站的所有组合都已遍历。

## 复核方式

固定浏览器、语言、币种、出发地、旅客数和视口，记录观察日期。逐条记录起点、动作、URL 或标签页变化、可见结果、返回后的状态。同场景在团队基线走一遍。视觉差异用同视口成对截图，跨页和状态保留用短录屏或逐步记录。动态报价以同一条记录跨界面一致作为验收条件。

## 差异清单

| 编号 | 动作与现象 | 证据及状态 | 变更 spec |
|---|---|---|---|
| E01 | Explore 点击 Price 等筛选按钮，源码缺少处理函数 | 基线静态检查，待运行复现 | 待认领 |
| E02 | 从目的地详情查看航班，基线缺入口且结果页固定航线 | 基线静态检查；原站启用态待补测 | 待认领 |
| E03 | 选中城市后，基线呈现三个 Tab，观察到的原站桌面详情是连续区块 | 原站 Miami 实测 + 基线静态检查 | 待认领 |

