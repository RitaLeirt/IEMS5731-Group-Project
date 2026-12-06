# 02 · 共享数据模型与字段词典

本文件定义字段一次。API 只组合本文件的类型；数据库列名示意为 snake_case，不要求 DTO 和表同形。默认字段必有、非 null；`?` 表示所在请求或响应可省略该字段，`| null` 表示响应明确未知/不适用。空数组是已知没有值，不等于未知。

## 基础类型

| 类型 | 字段／规则 |
|---|---|
| ID | 稳定不透明字符串；唯一性在资源类型内。不能用数组下标、标题、航班号或选项文案代替。 |
| LocalDate / Instant | 日期严格 YYYY-MM-DD，以相关地点当地日历为准；时刻 RFC 3339 且有偏移或 Z，比较以 UTC。禁止以字符串本地时刻直接算跨时区时长。 |
| Money | `amountMinor:int>=0, currency:ISO4217`。USD 31600 = $316。金额以整数传输；内部价格统一使用 Money；查询显示币种支持 USD、CNY、TWD，默认 USD。种子可以使用任一支持币种，同一个 API 响应只返回请求币种（换算规则见 03）。其他币种返回 INVALID_QUERY。 |
| GeoPoint / Bounds | `lat,lng` 为 WGS84 十进制度；纬度 [-90,90]，经度 [-180,180]；`south,west,north,east` 含边界，v1 不支持跨日界线（west≤east）。 |
| Page<T> | `items:T[], total:int, page:int>=1, pageSize:int 1..50`；页码默认 1，每页默认 20。筛选和排序在分页之前。 |
| PlaceRef / Place | Ref 为 `kind:airport\|city, id:ID`。Place 为 Ref 加 `name,countryCode,timezone,location:GeoPoint,airportCode:string\|null`；timezone 使用 IANA；机场另有 `cityId:ID`，城市可含多个机场。 |

## 航班与 Explore

| 类型 | 字段与约束 |
|---|---|
| LegQuery | `origin:PlaceRef,destination:PlaceRef,departDate:LocalDate`；起终点不同，不能展开成相同机场集合。 |
| TravellerCounts | `adults,children,infantsInSeat,infantsOnLap` 非负整数；至少 1 成人，膝上婴儿不超过成人；总数上限 9（Demo 默认）。 |
| FlightQuery | `tripType:one_way\|round_trip\|multi_city, legs:LegQuery[], travellers:TravellerCounts, cabin:economy\|premium_economy\|business\|first, currency?:string, filters?:FlightFilters, sort?:best\|cheapest, stage?:outbound\|return, selectedOutboundId?:ID, page?:int, pageSize?:int`。one_way 1 腿、round_trip 恰好 2 腿且为反向、multi_city 2–5 腿，按非递减日期排列。stage 默认 outbound。 |
| FlightFilters | 各键可省略：`maxStops:int 0..2, maxPrice:Money, airlineCodes:string[], allianceCodes:string[], maxDurationMinutes:int>0, minCarryOn:int>=0, minCheckedBags:int>=0, minLayoverMinutes:int>=0, maxLayoverMinutes:int>=0, minPrice:Money, connectingAirportIds:ID[], timeWindows:FlightTimeWindow[]`。空集合＝不限。 |
| FlightTimeWindow | `legIndex:int>=0, event:departure\|arrival, startMinute:int 0..1439, endMinute:int 1..1440`；当地时钟分钟值，起含止不含，startMinute < endMinute；同一腿同一 event 最多一个区间。 |
| FlightSegment | `id, origin:PlaceRef, destination:PlaceRef, departAt:Instant, arriveAt:Instant, marketingAirlineCode, operatingAirlineCode:string\|null, flightNumber, aircraft:string\|null, cabin, emissionsKg:number\|null`；可选 `departureTerminal:string,arrivalTerminal:string,legroomCm:number,amenityCodes:string[]`。实际起终点均机场；缺少的可选信息省略。 |
| FlightLeg | `id, segments:FlightSegment[], durationMinutes:int, stops:int`。连续有序，stops＝段数−1，时长含中转。 |
| FlightOffer | `id, legs:FlightLeg[], totalPrice:Money, bestScore:number, carryOnIncluded:int\|null, checkedBagsIncluded:int\|null, emissionsKg:number\|null, fareOptions:FareOption[]`。价格为本条报价覆盖的全行程、查询旅客总价，包含模拟税费，可选 `availableSeats:int>=0,emissionsComparisonPercent:number`（负数表示低于同口径基准，无基准省略）；不混用单人单程价。往返去程阶段若显示往返价，该 offer 仍关联完整双腿，前端只展示其中去程腿。 |
| FareOption | `id, label, totalPrice:Money, providerLabel, carryOnIncluded:int\|null, checkedBagsIncluded:int\|null`；可选 `baggageNote:string,refundable:boolean,changeFee:Money,termsNote:string`；只展示模拟供应商与价档，缺字段不是免费或不退。 |
| DatePricePoint | `departDate:LocalDate,returnDate:LocalDate\|null,minPrice:Money\|null`；null 表示该日期组合不可报价，不代表免费。 |
| PriceHistoryPoint | `observedOn:LocalDate,minPrice:Money,isSimulated:true`。observedOn 是 UTC 观察日期。minPrice 是该观察日记录的、同一固定行程及完整查询条件下的最低全程总价。 |
| LandingCard | `id, origin:PlaceRef,destination:PlaceRef,departDate,returnDate:LocalDate\|null,minPrice:Money\|null`；只是可重新执行的推荐查询，不是报价。 |
| ExploreQuery | `origin:PlaceRef,destination?:PlaceRef,travellers,cabin,currency?,dates:ExploreDates,filters?:FlightFilters,bounds?:Bounds,page?,pageSize?`；无目的地为 anywhere。 |
| ExploreDates | 固定 `{mode:"fixed",departDate,returnDate}`；灵活 `{mode:"flexible",startDate,endDate,durationNights}`。固定需有效往返组合，灵活默认窗口180天、7晚；窗口必须覆盖出返日期。 |
| ExploreCard | `destinationId:ID, place:Place, imageUrl:string\|null, bestOfferId:ID,minPrice:Money,departDate,returnDate:LocalDate,durationMinutes:int,stops:int`；卡片和地图标记同一个 destinationId 与报价。 |
| ExploreDetail | `item:ExploreCard, flightOffers:FlightOffer[], carriers:ExploreCarrier[], stays:ExploreStay[], stayTotals:{hotel:int,rental:int}, visitMonths:VisitMonth[], faqs:DestinationFaq[]`。兼容旧响应省略 `stayTotals` 和住宿预览图字段。 |
| ExploreStay | `StaySummary` 加 `previewPhoto:ExploreStayPhoto\|null`。`ExploreStayPhoto={url:string,sourceUrl:string,author:string,licenseUrl:string,licenseName:string}`；每个预览最多一张。 |
| VisitMonth | `month:int 1..12,lowC:number\|null,highC:number\|null,popularity:1\|3\|5\|null`。同一目的地每月最多一条。气温为摄氏度，前端换算为华氏度。热度 1、3、5 分别为低、中、高，null 表示未知。 |
| ExploreCarrier | `code:string, name:string, logoUrl:string\|null`。按每个报价首段去程的营销航司代码去重。SQLite 在 `carrier_logos` 中按航司代码保存站内静态资源路径，缺少资源时返回 null，前端显示航司代码。 |
| DestinationFaq | `id:ID,categoryCode:string,question:string,answer:string,isSimulated:true,source?:{label:string,url:string}`。按目的地保存的演示问答。question 和 answer 为纯文本。categoryCode 为稳定分类代码，例如 getting_around、trip_planning。All 由前端生成。source 是可选的 HTTPS 来源，含显示名称和目标 URL。 |

## Hotels／Vacation rentals

| 类型 | 字段与约束 |
|---|---|
| StayQuery | `kind:hotel\|rental,cityId:ID,checkIn:LocalDate,checkOut:LocalDate,adults:int,children:int,rooms?:int,currency?:string,filters?:StayFilters,bounds?:Bounds,page?:int,pageSize?:int`；入住包含、退房不含；天数用当地日历相减。酒店 rooms 默认 1；短租 rooms 不传。 |
| StayFilters | 各键可选：`minNightlyPrice:Money,maxNightlyPrice:Money,minRating:number,hotelClasses:int[],amenityCodes:string[],propertyTypes:string[],minBedrooms:int,minBathrooms:number,sort:relevance\|price_asc\|rating_desc\|reviews_desc`。星级≠住客评分；短租不可传 hotelClasses；酒店不可传短租房型、卧室或卫浴。 |
| StaySummary | `id,kind,cityId,name,location,coverImageUrl:string\|null,rating:number\|null,reviewCount:int\|null,nightlyPrice:Money\|null,totalPrice:Money\|null,amenityCodes:string[],hotelClass:int\|null,propertyType:string\|null,bedrooms:int\|null,bathrooms:number\|null,sleeps:int\|null`。评分 0–5；星级整数 1–5；非适用字段 null。 |
| StayDetail | `item:StaySummary,description:string\|null,photos:Photo[],reviews:Review[],reviewTotal:int,rates:StayRate[],locationInfo:StayLocation\|null`，可选 `contact:HotelContact` 和 `directionsUrl:string`。Photo 与 Review 字段见下文。reviews 为前 5 条演示评论，reviewTotal 为可读取的演示评论总数，不等于 StaySummary.reviewCount。无报价为 null/空 rates。 |
| HotelContact | `address:string,phone?:string,sourceUrl:string`。按酒店现有 property ID 匹配持牌住宿名录。电话使用带区号的显示文本。仅有已核实坐标的酒店返回 `directionsUrl`。 |
| StayRate | `id,providerLabel,nightlyPrice,totalPrice,cancellable:boolean\|null`，另可返回 `providerLogoUrl,feesNote,cancellationNote,bookingUrl`（均为 string）。bookingUrl 是供该费率使用的 HTTPS 跳转地址，缺失时省略。费率限定所查询日期及人数，包含模拟税费；每晚为总价/晚数、按最小币种单位四舍五入。 |
| FilterOptions | `groups:FilterGroup[]`；FilterGroup 为 `key,label,options:Choice[]`；Choice 为 `code,label`。保存稳定 code，不存界面翻译；范围数字和默认值以对应请求类型为准。 |

## 实体关系／数据库落点

- `cities 1—N airports`；`airlines 1—N flight_segments`；联盟以 airline_alliances 维护。城市搜索匹配该城市机场集合；不要用城市显示名作为外键。
- `flight_offers 1—N flight_legs 1—N flight_segments`；两个子表均有父 ID 和 position（同父内唯一）；`flight_offers 1—N fare_options`。教学实现允许跨报价重复种子航段，不强制再拆共享航班实表。去返配对用稳定的 outbound leg ID，不用航班号推配。报价条件（人数、舱等、种子日期）随报价或可查询关联保存。
- `explore_destinations N—1 cities`。地区/地点条件筛报价再选最低价；地图与卡片均从筛完的同一结果投影，别另存一份地图价格。日期矩阵与最低价根据同一批种子报价聚合。
- `stays N—1 cities`，`stay_amenities` 多对多；`stay_photos, stay_reviews, stay_rates` 以 stay_id 为 FK。费率种子至少有 check_in/check_out、人数/房量适用范围和币种。详情不得误用搜索中另一日期的报价。
- 原表列名可调整；公开 DTO 由后端 mapper 组装。首条往返联调的种子直接读取共享 fixture；seed.availability 对其中每条报价生效，人数四项与舱等须全部精确匹配，不推算未种子的组合。过滤、投影、排序和错误语义由后端/service 统一，前端只渲染。广告、收藏、用户、订单不入这次共用库；必要的非登录演示偏好只留本地。
- mock 与 HTTP 使用同一套公开字段，前端仅通过 service 消费。

### Explore 补充数据的入库约定

- [可选表结构](../../data/integration/explore-detail-supplement.sql)可用于单独准备的副本。任一表缺失时，已有演示库仍可读取。
- `stay_rate_booking_links.rate_id` 取 `integration_stay_rates.id`。录入链接之前应核对同一供应商、房源及适用日期。房源资料的来源页面保留在来源字段。
- `flight_price_history.search_key` 用 Node 的 `priceHistorySearchKey(validateQuery(search, places))` 生成。同一键和观察日期最多一条。当日没有采集值时留空档。

### What people ask 入库清单

| SQLite 表／列 | 扩充数据时如何填写 |
|---|---|
| `destination_faqs.id` | 稳定且全表唯一。改问题或答案的文案时沿用同一 ID。 |
| `destination_faqs.destination_id` | 对应 `destinations.destination_id`，例如 `hong-kong`。同一城市的不同机场共用该城市的问答。 |
| `destination_faqs.position` | 同一目的地下的显示顺序，从 0 或 1 起均可。服务端按 position、id 升序返回，同位置以 id 打破并列。录入新数据时优先给同城的各题分配不同位置。 |
| `destination_faqs.category_code` | 每条问答填一个稳定分类代码。已有 `getting_around` 和 `trip_planning`，分别显示为 Getting around 和 Trip planning。All 汇总全部分类，数据库无需为 All 复制行。 |
| `destination_faqs.question / answer` | 填可直接显示的英文问题和答案。两者均为纯文本，链接单独录入来源表。 |
| `destination_faq_sources.faq_id / label / url` | 可选，每题最多一条。用 faq_id 指向问题，label 写来源名称或页面标题，url 写可打开的 HTTPS 内容页。没有来源时省略整条关联。 |

示例种子在 [explore-destination-faqs.sql](../../data/integration/explore-destination-faqs.sql)。后端补充 `isSimulated: true`。前端根据题目和城市生成 Google 搜索链接，页脚和帮助链接直接由前端维护。

### When to visit 入库约定

`destination_months` 按目的地及月份记录 `avg_low_c`、`avg_high_c`、`popularity`。有温度的同月记录须满足低温不高于高温。数据库热度 `low`、`moderate`、`high` 分别由 API 转为 1、3、5，缺值显示未知。旺淡季分组由已有热度渲染，月份窗口、箭头和动画由前端管理。当前天气图标为展示元素。

### 航班页面状态（不是数据库表）

`JourneyState` 唯一定义为 `{query:FlightQuery, stage:outbound|return|itinerary, selectedOutboundLegId:ID|null, selectedOfferId:ID|null}`。`query` 保存已规范化的搜索条件，不重复内嵌阶段或选中 ID；映射 HTTP 返程请求时才加入 `stage:"return", selectedOutboundId:selectedOutboundLegId`。`selectedOfferId` 表示选完的完整行程报价，不能用返程航班号或列表位置代替。若需识别同一搜索，比较归一化的航段、旅客、舱等、币种与筛选；仅换排序/分页不清除选择。

## 住宿详情字段

- StayLocation 为 `{neighborhood:string|null, summary:string|null, score:number|null, nearby:NearbyPlace[]}`；score 0–5。NearbyPlace 为 `{id:ID, name:string, category:"sight"|"restaurant"|"airport"|"transit", location:GeoPoint|null, distanceMeters:int|null}`；未知距离不是 0。NearbyPlace 可选 `distanceMinutes:int>=0,imageUrl:string,rating:number,reviewCount:int>=0`。地图酒店坐标取 item.location，不重复存。
- Photo 为 `id,url,alt,category:"room"|"bathroom"|"exterior"|"amenity"|"living_area"|"kitchen"|"view"|"other", position:int>=0`。photos 按 position 升序，再按 id；UI 分组不复制记录。Review 为 `id,score,body,sourceLabel,topics:string[]`（稳定代码），可选 `visitedOn:LocalDate,languageCode:string`；reviews 为课堂示例评论，按 fixture 的 position、id 返回，不当成真实 Google 评论。
- 存储：`stay_locations.stay_id` 唯一外键（可无），`stay_nearby_places.stay_id` 外键与分类；`stay_photos` 加 category/position，`stay_review_topics` 用 (review_id, topic_code) 唯一。空数组表示没有数据；不得把单张示意素材当成多张房间照片。面包屑由 cityId 与地点字典拼装。

### Explore 素材与住宿数量交接

- 航司图标以去程首段的营销航司代码关联 `carrier_logos.carrier_id`。提交 `asset_path` 指向的站内图片，并在浏览器确认可加载。缺图时 `logoUrl` 为 null。
- 酒店预览以 `stay_id` 关联 `explore_stay_photos`。交付对应房源的实拍图、可加载的站内图片路径、来源页、作者和许可。验收 Explore 缩略图时检查实际显示的图片；SVG 示意图仅作回退。住宿列表封面取 `stay_photos` 的第一张，同一房源应与详情相册对应。
- `stayTotals.hotel` 和 `stayTotals.rental` 分别等于同一目的地、日期、人数和币种下住宿搜索分页前的 total。预览最多展示三条。旧详情响应省略数量时，前端从对应住宿搜索读取 total。

## 航班筛选扩展

| 对象 | 字段 | 数据来源与缺值规则 |
|---|---|---|
| FlightFilters | `minCheckedBags?: int ≥ 0` | 使用同一条 FlightOffer 的 `checkedBagsIncluded`。零或省略不限。正数要求明确额度达标，缺值不匹配，不跨价档拼接权益。 |
| FlightFilters | `minLayoverMinutes?: int ≥ 0`、`maxLayoverMinutes?: int ≥ 0` | 按同一程内相邻航段计算，即下一段起飞的绝对时刻减去上一段到达的绝对时刻。使用 ISO 8601 的时区偏移，所有中转必须处于闭区间。直飞无中转，保留在结果中。不可解析或负时长在启用该筛选时不匹配。 |
| FlightFacets | `airlines: {code,label}[]`、`connectingAirports: {code,label}[]`、`maxPrice: Money|null`、`maxDurationMinutes: int`、`maxLayoverMinutes: int` | 同一搜索及阶段下、应用可选筛选和分页前的候选集。无报价时列表为空、价格为 null、分钟上限为 0。中转机场仅取中间航点。 |

当前演示库 `v1_offers.dto_json` 的 12,465 条 demo 报价均有 `checkedBagsIncluded`，`v1_segments` 已有带时区偏移的起降时间。上述已启用能力无需新表或补种子。

### 待补数据与后续接口字段

| 能力 | 建议补充 | 规则 |
|---|---|---|
| 排除 Basic Economy | FareOption 增加可空 `fareFamily: basic_economy \| standard_economy` | 由价档数据明确标记。启用排除条件时，未知价档不匹配。筛选和代表价格使用同一价档，需补齐价档与价格关联后启用。 |
| 较低排放筛选 | 补 FlightOffer 的 `emissionsKg` 与 `emissionsComparisonPercent`，并给演示数据注明按可比路线、舱等的基准口径 | 两字段均已在模型预留，当前 demo 为空。低排放阈值及基准由后续契约确定。缺少基准时不显示百分比，也不参与低排放筛选。 |
| 隐藏独立出票／自行转机 | FlightOffer 增加可空 `separateTickets`、`selfTransfer` 布尔字段 | 由演示报价明确标记。隐藏模式仅保留两项都明确为 false 的报价，不用经停次数推断。 |
| 地点联想增强 | 继续用 `Place.cityId` 建立城市与机场关系；展示地区与距市中心距离时补对应属性 | 现有查询一端使用一个 PlaceRef。若允许任意机场多选，应先扩展查询形状、回程镜像和重叠机场校验。 |

### 返程展示所用字段

- `FlightLeg.typicalEmissionsKg?:number` 为当前方向同口径的每位旅客典型排放千克数，必须大于 0。当前方向估算为所有航段 `FlightSegment.emissionsKg` 相加；任一航段缺失则方向估算未知。相对百分比按 `round((estimate / typical - 1) * 100)` 计算。演示基准和估算均为模拟数据。
- `FlightOffer.separateTickets?:boolean` 表示完整行程是否使用独立出票。true 时显示提示，未知时省略。已知行李额度沿用报价级字段，0 明确显示为零，null 或缺字段省略，独立出票的各票行李额度未知时不得推断。
- `FlightFilters.lowerEmissionsOnly?:boolean` 仅保留当前展示方向估算低于典型值的报价，估算或典型值缺失的报价不符合该筛选。返程使用第二腿，其他用第一腿。查询的 `FlightFacets.hasEmissionsComparison?:boolean` 为 true 时可启用该筛选。

### 排放说明与尾迹字段

- `FlightLeg.contrailWarmingPotential?:low|medium|high` 表示该方向的尾迹增温潜势，独立于温室气体排放量和典型值比较。未提供时显示估算缺失，不能从排放百分比推断。演示字段为模拟等级，包含少量缺值。
- `FlightSegment.emissionsKg` 的单位为每位旅客、所选舱等的 kg CO₂e。在同方向全部航段有估算时求和。百分比只在有有效典型值时计算。项目演示规则使用四舍五入后的百分比，-5% 至 +5% 显示为 Avg emissions，区间之外显示有符号百分比。无典型值时只显示绝对量。“Lower emissions only”使用同一比较分类。

### 典型排放历史数据

计算范围是方向机场对、舱等及航班出发前一自然年。透明的模拟历史样本存入 `demo_flight_emission_history`，含基准年份、每人 kg CO₂e 和用于加权的模拟运营日。样本至少 3 条才从运营日加权中位数生成 `FlightLeg.typicalEmissionsKg`。已有绝对估算沿用，缺值的演示航段按模拟距离与舱等模型补齐。前端直接消费计算后的典型值，百分比规则沿用 ±5% 平均区间。

`demo_flight_leg_climate` 保存每方向估算、对比市场、可空的典型值及必填的模拟尾迹等级，并与 `v1_legs` 关联。对应 DTO 材料化 `contrailWarmingPotential`，有基准时额外包含 `emissionsBaseline?:{referenceYear:int,sampleSize:int,source:"simulated_route_history"}`，供前端说明历史来源。绝对排放与尾迹是独立字段，fixture 不参与模拟数据补齐。
