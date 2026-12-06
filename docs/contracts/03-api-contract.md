# 03 · API 与结果规则

Base `/api/v1`，UTF-8 JSON。字段与约束见 [02-data-model.md](02-data-model.md)。成功直接返回指定对象或 Page，不再套一层 data；详情 ID 从 URL path 读。搜索使用只读 POST，便于传条件数组，不建订单、不写数据库。返回 field 错误用 JSON 路径（如 `legs[0].departDate`）。接口全用模拟数据。

| 路径 | 请求 | 响应 / 用途 |
|---|---|---|
| GET /places?q= | q trim；空时最多返回 6 个预设；非空匹配城市、机场名称或代码 | `{items:Place[]}`，非空最多 8 个；完整机场代码首位，其余按稳定 ID |
| GET /flight-recommendations?originId= | 可选稳定城市/机场 id，缺省使用种子起点。可选 currency、cabin、travellers、filters 使用 FlightQuery 同名字段的含义（后两项在 URL 中为 JSON）；省略时为 USD、经济舱、1 成人、无筛选。推荐日期和目的地取匹配卡片，点击保留其余查询条件 | `{items:LandingCard[]}`，首页推荐卡 |
| POST /flights/search | FlightQuery，可选 `includeFacets: boolean` | `{results:Page<FlightOffer>,minPrice:Money\|null}`；minPrice 对**所有过滤后候选**计算，不能取分页首行或写死。Best、Cheapest 复用同一接口切 sort |
| GET /flights/offers/{id}?currency= | 报价 ID；currency 可省略，默认 USD，前端从搜索条件带入 | FlightOffer；列表展开展示的对象就是该 ID。可先从列表使用已有 legs，详情取同一对象补数据 |
| POST /flights/offers/:id/validate | FlightQuery | 当前查询匹配的完整 FlightOffer（去程分组前）；无效或不兼容返回 409。Explore 指定报价使用此入口。 |
| POST /flights/date-prices | `{search:FlightQuery,departFrom,departTo,returnFrom?,returnTo?,durationNights?}`（LocalDate；单程不传回程范围，往返必传） | `{points:DatePricePoint[]}`；日期范围含首尾，每轴最多31天，返程早于去程的组合不生成，未种子日期返回 null；Date grid 为二维，往返 Price graph 必传非负整数 durationNights，回程范围须等于去程范围平移对应天数，仅返回该长度的点。无价不可应用 |
| POST /flights/price-history | `{search:FlightQuery,observedFrom:LocalDate,observedTo:LocalDate}`。search 为单程或往返的 outbound 查询，出返日期固定。观察范围含首尾，最多 90 天。 | `{points:PriceHistoryPoint[]}`，按观察日升序。没有对应历史记录时返回 200 和空数组。 |
| POST /explore/search | ExploreQuery | Page<ExploreCard>；卡片、非分页最小演示场景下的地图点来自同一返回集合。若将页面分页，地图明确只显示当前页，不从另一个未过滤数据源造点 |
| POST /explore/destinations/{id}/detail | 同一 ExploreQuery，id 为 destinationId；显式 destination 若提供必须匹配 | ExploreDetail。点 View flights 使用卡片的起终点、出返日期、舱等、人数与筛选生成 FlightQuery。目的地 ID 存在但当前无匹配报价时响应 409。faqs 始终返回数组，按目的地和存储顺序给出，无问答时返回 []。住宿预览按类型最多 3 项。stayTotals.hotel 和 stayTotals.rental 复用同条件住宿搜索的分页前总数。每项 previewPhoto 可为 null，存在时返回 URL、来源、作者和许可，coverImageUrl 可用于缺图回退。 carriers 按首段去程的营销航司代码返回名称和可空的站内 logoUrl。 |
| POST /stays/search | StayQuery | Page<StaySummary>；kind=hotel / rental 分流；无结果 200 + 空列表 |
| POST /stays/{id}/detail | 与列表相同 StayQuery，id 为住宿 ID | StayDetail；静态详情可展示，若该日期无报价则 rates=[]、价格 null，无需将整间酒店判 404 |
| GET /stays/{id}/reviews | page 默认 1，pageSize 默认 5、上限 50；可选 topicCode | Page<Review>；仅演示评论。住宿不存在为 404，已存在但无对应评论为 200 空列表 |
| GET /filters/{scope} | scope=flights / explore / hotels / rentals | FilterOptions；下拉使用稳定 code，推荐与种子配置同源。flights 可带 URL 编码的 search（FlightQuery JSON），航司选项取当前条件下有价的航司；枚举时只放开 airlineCodes，其余条件仍生效 |

## 规则

- **航班验证与筛选**：默认 best、outbound、USD、无筛选（亦支持 CNY、TWD）。对每一腿按查询当地出发日期、机场范围、舱等匹配，对全程应用筛选。maxStops / maxDurationMinutes 按每腿上限；minPrice / maxPrice 用请求币种下的全程总价，均含边界；下限大于上限报 400（field=filters.minPrice），币种不同的价格条件报 400（field 指对应价格）。connectingAirportIds 组内任一匹配即可，只匹配中转机场，不匹配首末机场。timeWindows 对指定腿的首段起飞或末段落地按机场当地时间匹配；腿序号越界、重复窗口或无效区间报 400。airlineCodes 在同组内 OR、allianceCodes 在组内 OR；两组都提供则候选要同时满足两个条件。minCarryOn=0 或未传均不限，>0 时已知包含数须达标，未知不得合格。价格、行李与联盟来自同一报价，不能跨候选拼字段。
- **往返分步**：首屏 outbound 候选可带两腿完整组合并显示该组合价；按同一去程首腿 ID 去重，选择最便宜的组合代表该去程（同价 ID 升序），再应用排序。只展开不改变阶段；从结果点选去程时把页码重置为 1；翻页或改变排序不改变选择。点选择去程传同一查询、`stage:"return",selectedOutboundId`（值取 `offer.legs[0].id`），返回仅与此去程兼容的完整组合；此时前端展示第二腿候选。选返程拿该组合的 offer ID 显示全程。选定去程 ID 与当前查询条件不兼容报 409（field=selectedOutboundId），不回退到默认产品。return 必须传非空 selectedOutboundId；outbound 不得传它。缺失、错型或阶段组合错误报 400（field 指向对应字段），先完成参数验证再查报价。one_way / multi_city v1 返回全程组合，不能发 return 阶段；多城市展示行程总览。
- **排序与分页**：best = 固定演示 score 降序、totalPrice 升序、ID 升序；cheapest = totalPrice 升序、ID 升序。不是 Google 的算法；缺数据不颠倒顺序。搜索 total 与 minPrice 以当前阶段可见候选全集为准。日期工具忽略 sort/page/pageSize，只支持 outbound 阶段；逐日期重新用同一筛选口径，不能复用首屏静态价格。v1 不实现历史价格预测。
- `departure_time` 和 `arrival_time` 按当前阶段航段的机场当地日期和时间排序。`duration` 按当前航段时长排序。`emissions` 按报价的 `emissionsKg` 从低到高排序，缺值置后。相同值按总价和报价 ID 排序。以上排序均在分页前执行。
- **Explore**：灵活日期先在指定窗口、时长和筛选下找兼容报价，再按目的地选最低价（并列 ID 升序）。条件变化后列表与地图同时刷新。返回卡片所选 offer 的金额与币种。客户端只在启用跟随地图且拖动结束时提交 bounds；关闭时不随拖动发新查询。
- **酒店／短租**：入住日含、退房日不含；人数、房数验证先于查询，同样的条件用于列表和详情。设施组内 AND，类型/星级各自 OR，其他条件互相 AND；价格筛选看符合日期/人数且换算到查询币种后的最低每晚价。minNightlyPrice、maxNightlyPrice 可各自省略，提供时须使用请求币种，两端均含等号；两端同时提供且 min > max 报 400（field=filters.minNightlyPrice）。任一价格边界存在时，无报价的对象不命中；都未设置时，可保留无报价对象，按选定排序规则处理。排序发生在分页前：relevance（默认）按稳定 ID 升序，无专有评分；price_asc 按已换算最低每晚价升序；rating_desc 按评分降序；reviews_desc 按评论数降序。三种显式排序都将对应字段为 null 的记录置后，并以 ID 升序打破并列；0 是已知值。不得在前端对已分页结果另行排序。酒店列表不强制混入短租；这是课程版简化，不是原站声明。
- **纯 UI 状态**：焦点、菜单开关、浮层位置、选中 tab、浏览器前进/返回由前端维护；切换二级页保留查询和选中对象 ID。语言显示仅前端本地处理；币种按下文换算规则重新发查询；地图拖动只是传查询范围，不另建占位地图 API。

## Explore 目的地问答

- 在 `POST /api/v1/explore/destinations/{id}/detail` 的 200 响应中读取 `faqs`。问答按同一个目的地 ID 查询，和同城报价的日期、人数、舱等、币种独立。
- 分类切换、展开和收起使用已返回的数组。展开可显示 `source.label` 与 `source.url`，缺少来源或来源 URL 无效时省略 `source`。Google 搜索入口由前端根据题目和城市生成。
- 旧库缺问答表或该目的地没有问答时返回 `faqs: []`。旧库缺来源表时仍返回问题和答案。空数组时前端隐藏问答区，页脚链接继续可用。

实际字段形状示例，摘自目的地详情的 `faqs` 数组：

```json
{
  "id": "demo-faq:hong-kong:transport",
  "categoryCode": "getting_around",
  "question": "Can I use Octopus on the Star Ferry?",
  "answer": "Yes. You can tap an Octopus card at the ferry gate.",
  "isSimulated": true,
  "source": {
    "label": "Hong Kong Tourism Board · Star Ferry",
    "url": "https://www.discoverhongkong.com/eng/place-to-go/travel.guide-star-ferry-pier.html"
  }
}
```

## 固定行程价格历史

- 历史按各腿有序的地点 ID、地点类型、出发日期、旅客、舱等和有效筛选匹配。同类多个航司、联盟或中转机场的传入顺序不影响匹配。排序、分页和纯显示币种不影响匹配。金额筛选保留其币种及界限。
- 每个观察日只返回已经存储的最低价，换算为请求币种。无数据的观察日省略。Date grid / Price graph 仍从现有 date-prices 对不同出行日期查询。
- v1 价格历史为只读。降价追踪待定义订阅归属、触发条件和通知渠道。

## HTTP 错误

| HTTP | code | 何时发生 |
|---|---|---|
| 400 | INVALID_QUERY | 类型、日期、枚举、不支持的币种、无效区间、错误阶段组合 |
| 404 | NOT_FOUND | 直接读取的对象 ID 不存在；列表没有结果不属于此类 |
| 409 | SELECTION_STALE | 已有对象在同一有效查询下不再满足/不能配对 |
| 500 | INTERNAL_ERROR | 未预期失败，省略内部异常细节 |

航班详情先校验币种（不支持时 400，field=currency），再按完整报价 ID 查询；不存在时 404、field=null。输入合法但无匹配的搜索返回空 Page 和 minPrice=null。错误形状固定：`{"error":{"code":"INVALID_QUERY","message":"Return date is earlier than departure.","field":"legs[1].departDate"}}`；不适用时 field=null。路由切换或快速重复输入时，前端取消前一个请求或忽略过期响应；后到的旧结果不得覆盖新条件。
## 日期、选中项和币种

- **同日合法，时序必须合法。** 往返查询返程当地日期早于去程当地日期报 400（field=legs[1].departDate）；两者相等可查。配对时比较绝对时间，返程第一段起飞须严格晚于去程最后一段到达。合法日期但没有时序匹配的报价返回 200 + 空列表；已选去程与当前条件不兼容报 409。不能仅凭日期相等拒绝，也不能把时区字符串直接比较。
- **往返价只读完整组合。** 出发列表每个去程显示其最低兼容往返组合的总价并标「起」或“from”；返程列表每一行显示该行完整组合自己的 `totalPrice`；完成选择后行程同样使用该 `FlightOffer.id` 对应的 `totalPrice`，不得把往返两个显示价相加或取较大值。用户选中的返程可能比去程页的起价高。
- **恢复与回退。** 把 `JourneyState` 编入 URL 作为可恢复状态的唯一来源；浏览器返回恢复阶段、条件和对应 ID。只修改排序或页码保留选择；修改出发地、目的地、日期、人数、舱等或过滤条件清除两个选择并回到去程阶段。单独切换显示币种时重新搜索；已选完整行程仅在新查询仍包含同一组合时保留，并按该 ID 重新请求目标币种详情。无匹配或读取失败时立即清空旧价，允许重新选择。详情展开不修改阶段或选中 ID。
- **演示换汇，不是实时行情。** 统一的种子汇率：每 1 USD 等于 7.20 CNY 或 32.00 TWD。三个币种的小单位都是 1/100。用精确十进制按 `源小单位金额 × 目标币种每美元单位数 ÷ 源币种每美元单位数` 直接换算，最后四舍五入到整数。价格筛选、价格排序、起价和酒店详情在同一请求币种内对照；并列继续按原排序规则。设置币种会发新查询，不能只换货币符号。同一个响应、卡片和结果不得混币。排序按本响应的已转换金额，四舍五入致同额时走稳定 ID。

## 住宿详情

- 使用 `POST /stays/{id}/detail` 返回 StayDetail。直接进入详情与从列表打开使用同一个 ID、同一个标准 StayQuery；同一详情内切页签、地图子页签、打开/关闭照片查看器不重复请求详情。改日期、人数或币种才用修改后的 query 重请求并刷新 rates；保留当前页签，明确无报价的状态，不沿用旧价。
- 前端保留列表上下文与详情直接链接两种入口；返回到已知列表恢复原筛选，直接链接没有列表历史则用当前详情查询打开列表。酒店支持六页签，租赁使用五页签，Nearby places 置于 Overview。同一资源更新所选 tab/图片的 URL 实现由前端决定。
- 地图和照片分组消费详情响应。评论按 position、ID 排序，详情首批与第 1 页一致；点击查看更多才请求下一页，选主题从第 1 页重取，total 为该主题可读取的演示评论数。附近地点没有数据则隐藏空分类；没有照片时显示明确空态；只有合成示意的前端必须标注。不得请求真实供应商数据。
- rates 中的 bookingUrl 随当前可售费率返回，只传显式配置的 HTTPS 地址，省略无效、带凭据或缺失的地址。服务返回该地址供前端使用，房源来源链接不用于预订。无链接时仍正常返回该费率。

## 行程价与报价展示的边界
选中组合的 FlightOffer.totalPrice 为唯一行程价；FareOption.totalPrice 必须为该组合及当前币种下的完整报价，不是前端对行程价自行加价。前端展示前两条（或不足两条全展示），以 totalPrice 升序再按 id；更多报价展开/收起不改变选中 ID、URL、或新增接口请求。fareOptions=[] 显示暂无模拟报价并保留已选航段。缺少行李、退改、航站楼或机上设施时显示未提供，不从航司或票价标签猜测。

## 航班结果筛选与可选聚合

`POST /api/v1/flights/search` 请求可传 `includeFacets: true`。仅显式请求时返回 `facets: FlightFacets`，省略或传 false 保留原响应。聚合在机场、日期、舱位、旅客及搜索阶段匹配后计算，早于可选筛选、去程去重和分页。返程只聚合已选去程对应报价。金额采用查询币种，`maxPrice` 为全候选总价上限，结果的 `minPrice` 仍只反映筛选后的报价。

`filters.minCheckedBags`、`filters.minLayoverMinutes`、`filters.maxLayoverMinutes` 可用于航班搜索、日期价格比较和支持 FlightFilters 的 Explore 查询。托运行李按展示报价已包含额度筛选，不修改票价。中转范围在一程内按相邻航段计算，不把往返之间的停留当成转机。正数托运行李阈值遇未知额度时不匹配；中转上下界都包含，直飞保留。非法数值或反向区间返回 400，反向区间的 `field` 为 `filters.minLayoverMinutes`。非布尔 `includeFacets` 返回 400 且 `field=includeFacets`。价格历史仍按已存的完整查询快照精确匹配；新筛选组合缺少独立快照时返回空观察，原快照键保持兼容。

Basic Economy、低排放和独立出票／自行转机仍待补数据及实现，前端不提交这些条件。

### Explore 地图候选点

- `POST /explore/search` 可传 `includeMap: true`。响应保留按价格排列的分页列表，并额外返回 `mapItems`。地图候选点最多 120 条，使用与列表相同的航班、筛选和 `bounds` 条件。
- 每个候选点返回 `destinationId`、`place`、`minPrice` 和 `priority`。主要城市的 `priority` 为 1，其余为 0。地图点按优先级排列，同级按价格排列。前端按缩放级别、视口和像素间距选择显示的标记。
- 目的地缺少实景素材时，`imageUrl` 返回 `null`。演示插图可保留在资料库中，前端用静态缺图状态展示。

### 选择返程

同一 `POST /flights/search` 用 `stage:"return"` 和 `selectedOutboundId` 返回兼容组合。报价总价包括去返两腿和全部旅客。返程排放排序按第二腿的航段估算合计，缺值置后。默认首屏第一条展示为推荐，其余保持 API 顺序。查看更多仅展示该页已返回的更多记录。已选去程仍有效但筛选无匹配时返回 200、空列表及 null 最低价；无兼容候选的去程仍返回 409。

## Booking summary

`GET /api/v1/flights/offers/{id}/booking-options?currency=USD` augments the validated offer with originName, destinationName, carriers (code, name, optional logoUrl), sellers (name, totalPrice), observations (date, totalPrice in chronological order) and isSimulated. Totals cover the same party and itinerary as the offer. Missing supplemental data yields empty arrays. Offer lookup and currency errors follow the offer detail endpoint. Demo seller markups and dated price indices come from flight-booking-demo.sql. These series describe the selected offer in the course simulation.

- `filters.lowerEmissionsOnly` 使用当前方向的比较分类，百分比四舍五入后小于 -5% 的已知报价才符合筛选。返程仍按当前方向计算百分比。前端可直接用可选的 `FlightLeg.contrailWarmingPotential` 展示尾迹说明。

- 排放详情继续通过航班搜索和报价接口返回。当前方向 `emissionsBaseline` 标明模拟历史基准年份与样本数。只有历史覆盖足够才返回该对象和 `typicalEmissionsKg`。

## Exchange rates and stay photos

GET /api/v1/exchange-rates returns a rates object keyed by supported currency code. Each value is a positive integer string on the same scale. Convert minor units by multiplying by the target rate and dividing by the source rate, rounding the final result once. The SQLite service reads v1_fx for each request. Flight prices, lodging prices and active price filters use the same ratios.

Property detail photos use the ID, position, URL, accessible description and category stored in stay_photos. The demo seed assigns local gallery assets when generating inventory. To populate photos in an existing demo file, run node scripts/simulated-stay-photos.mjs <sqlite-file>. Re-running it preserves populated URLs. The rates response provides inventory for the requested dates and party, with nightlyPrice and totalPrice in the requested currency.
