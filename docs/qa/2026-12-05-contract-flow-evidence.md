# 01 · 原站流程与证据

标记：**实点**＝本次在云浏览器实际操作；**补证**＝本机先前实测或项目既有走查；**未验**＝防止将推测当事实。观察日期：2026-12-05 香港时间；英语、美国地区、USD，Google 可能因地区/数据而改变界面。下表只有公共界面的行为，不采用原站隐藏接口或数据。

| 编号／证据 | 入口与动作 → 实际反应 | 对课程契约的影响 |
|---|---|---|
| F01 实点 | [Flights 首页](https://www.google.com/travel/flights?hl=en) → 点洛杉矶到旧金山的推荐卡，进入结果，显示对应出发与返回日。首页有行程类型、乘客、舱等、起终点、出返日期。 | 首页卡片和搜索表单都构造同一搜索上下文；机场与城市地点可区分。 |
| F02 实点 | LAX→SFO 结果见 Best/Cheapest、Stops、价格工具；点某行 Flight details，**原位展开**机场、起降时刻、时长、飞机体验和排放。该行仍保留独立的 Select flight。 | 展开详情不等于选择报价，更不等于预订。用稳定报价 ID；设施和排放能缺，不写 0 冒充。 |
| F03 实点 | 结果页点 Date grid，显示去程×返程日期组合的表格，并可切到 Price graph。 | 返回日期对及相应最低价，不能以每月一维数组冒充往返矩阵。价格历史不是改日期的价格曲线。 |
| F04 补证 | 本地 `docs/user-flows.md` 记录了往返：选择去程后出现反向的返程列表，再选返程进入行程／价格档位。此轮未重新点击 Select。 | 两段方向独立，选择去程只是中间状态，不持久化订单。价档与外部供应商跳转不作真实交易。 |
| E01 补证 | [Explore](https://www.google.com/travel/explore?hl=en) 实测 All filters 左侧锚定、面板内可滚；航空联盟可复选、手提行李有步进器；顶部单独选择人数和舱等。既有走查：卡片／地图点打开城市面板，Flights / Stays / When to visit，View flights 可新标签带条件。 | 查询需要保留筛选；卡片和地图同源；行李的筛选条件与数据未知必须区分。各页签未逐一实点，不承诺完全一致。 |
| H01 实点 | 从 LAX→SFO 结果点 Hotels，酒店结果继承 San Francisco 与出/返日期为入住/退房时间。列表有日期、筛选、价格及地图。点 The Mosser Hotel 的 View prices，选中酒店变为右侧详情，URL 状态变化，Prices 被选中，同时保留结果。 | 酒店详情和列表共享住宿 ID、日期、人数；打开价格可以指定默认 tab，但 tab 本身不必新增接口。 |
| R01 实点 | 从顶部切到 Vacation rentals，仍在住宿搜索应用，切到短租搜索，看到 Property type、Rooms、Amenities。点 Nob Hill Charm 的 View details，出现该房源详情，并有 Back to list of all results。 | 酒店/短租可以共用住宿查询协议，但类型枚举、过滤项及默认 tab 不同；保留原搜索。 |
| R02 补证 | 既有本机走查记录酒店/短租都有 Overview / Prices / Reviews / Photos / About，短租 View details 默认 Overview；本次云浏览器未对五个 tab 分别跨样本复测。 | 统一住宿详情资源，必要时按 tab 延迟加载；不为纯 UI 切换新增数据模型。 |
| G01 边界 | Google 账号、价格订阅、真实供应商购票/订房、广告、AI 找票和帮助站外链接不属于本数据契约。 | 不调用真实服务、不记录个人数据；需展示的外链壳不参与后端联调。 |

**未复测：**多城市后半程、无结果提示、每项住宅筛选组合、不同地区酒店/短租布局、所有二级页与返回路径的穷举。模块负责人按已有 `docs/user-flows.md` 与 QA 补证，不用本表替代逐页验收。官方参考：[Flights 桌面说明](https://support.google.com/travel/answer/2475306?hl=en-EN) · [最佳/最便宜及价格工具](https://support.google.com/travel/answer/7664728) · [Hotels 说明](https://support.google.com/travel/answer/6276008?hl=en)。
## 01:30 HKT 本地复测补记

- L01：Explore 展开 All filters，已出现承运人复选及随身行李加减；原站同期存在航空联盟复选及全选开关，本地抽测未见同级联盟控件。本地舱等已可展开；人数和出发地交互未验收。开 Hong Kong 卡片后，View flights 在新标签打开内部航班结果，携带目的地、舱等、日期和筛选；当前 URL 无独立 origin/旅客参数。
- L02：航班详情原位展开；实际选择去程和返程后出现行程页和 Booking options。首条同选得到 US$316；这是演示表现，不代表去返组合、跨日和金额契约已连接。源码确认旧行程页取两侧金额较大值作为总价，与直接读取唯一完整组合总价的契约不同。
- L03：Hotels → View prices 进入 Prices，Vacation rentals → View details 进入 Overview，两个详情都暴露五个页签。未跑完所有页签的键盘/返回和视觉。US$ 导航同时出现 CN¥ 酒店与 NT$ Explore 报价，当前版本没有统一币种后的结果。

## 02:00 HKT 住宿二、三级路径（实际点击与 DOM 对照）

- H02：酒店有两种呈现。此前列表 View prices 进保留列表的详情；本轮分享链接进入酒店独立详情。原站和本地酒店均有 Overview / Prices / Reviews / Location / About / Photos 六页签。原站独立路由用各子路径，本地用同一 ID 的 tab 查询参数。原站 Reviews 有聚合、来源与主题，Location 有 Nearby places 与地图子页签，Photos 有分组照片。本地 Reviews 仅聚合，Location 只有示意图与单点；Photos 是单张占位。独立详情与列表详情不能互相替代验收。
- R03：原站从租赁列表的 View details 打开详情并保留列表上下文，观察到 Overview / Prices / Reviews / Photos / About 五页签，Nearby places 在 Overview 中；本地租赁实际有第六个 Location 页签，不把它当原站已观察项。逐个实点本地六页签，Close 返回列表；原站点过全部目标页签，Prices 的选中态有异步过渡，Back 点击后详情关闭尚未复核。供应商选项只观察标签，未访问或预订。
- G02：本地租赁 Photos → Enlarge property illustration → 对话框底部 Close，验证关闭并返回同一 ID 与 Photos 页签，焦点回到触发按钮。顶部 Close dialog 点击后仍显示，需复测；原站完整灯箱及键盘交互未验。

## 03:00 HKT 航班往返／行程页实测
原站 Chicago→Los Angeles，先展开航班、选第一条去程，再选第二条返程。行程先显示 Getting prices，再到 Selected flights 与 Booking options；按钮默认只展示部分选项，点击展开额外选项。价格追踪涉及账号，未操作。已走到真实供应商前的页面边界，未进行预订。本地 PVG→HKG 走相同操作类型，第二条返程保存到 URL，重载同一行程，Change return 回到保留去程的返程列表。此为独立输入的结构对照，不对实时价或整体视觉打分。

## 04:00 HKT 租赁详情和 Explore 筛选
- R03 本地从 Guest rating 4.0+ 列表进入 View details，修后页签严格按 Overview / Prices / Reviews / Photos / About 排列；键盘右箭头切到 Prices；逐点其余页签；Close 返回携带原筛选的同一 URL。旧 tab=Location 显示 Overview，并滚动到视口内 Nearby places 及地图。原站 Chicago 与本地 Hong Kong 的房源不同，不作照片/单价视觉验收。原站可见五页签，Nearby places 在 Overview；部分点击有异步选中，关闭动画未最终核验。
- Explore 实点 Airlines：原站有 Select all airlines、三种联盟和 Clear，选择 Oneworld 后总开关取消勾选；Clear 恢复不限。本地只有航司列表（360px 宽/12px 圆角，原站 360px/8px），缺总开关和联盟；仍待实现。不把现有本地筛选当契约上限。

## 05:00 HKT Explore 航司筛选实测
- E02：原站总开关默认打开，关掉后进入选择态；选联盟并 Clear 的行为已观察。课程版空选择仍不限，选项实际改变结果和同行地图点。点击 View flights 在新标签继承联盟，刷新后结果仍匹配。Flights 的额外航司下拉仍可能展示不兼容候选；Explore 出发地/人数未在本轮修复。原站导航抽屉有 Flight Deals、Tracked flight prices 等入口；前者为待查范围候选，后者账户相关功能未触发。


## 06:00 HKT 入口与同站新路径
- 原站 Travel 公共入口实际转到 /travel/flights。本地 / 与 /travel 已改为 /flights，无需凭旧 PRD 假定存在独立 Travel 首页。原站 Flights 热门目的地点击洛杉矶卡进入同站独立落地页，含航班概览、航司、机场、季节和 FAQ，本地目前没有等价页。记为前端覆盖缺项，不与已有搜索结果页混算。
- 原站导航 Flight Deals 实点后当前页面仍在 Flights，本轮没有确认可用独立页面；仍做观察候选，不能将其当作已复刻。
- Explore → Flights 继承某联盟后，兼容航司仅一家时，本地隐藏二次航司下拉；Clear 后候选重新出现且刷新不恢复旧筛选。课程版操作，不推断原站细节。
