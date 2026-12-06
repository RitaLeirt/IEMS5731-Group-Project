# 04 · 三层共用联调样例

## 首条可执行联调：S01–S12

[flight-roundtrip.fixture.json](flight-roundtrip.fixture.json) 是该轮唯一的可机读种子和 HTTP 断言。只加载这份 fixture 的 seed 后执行 S01–S12；下方较广的 F/E/H/R 数据另跑，不要混载。本文件例子不是单独维护的种子。前端 mock 读取同一份 seed；数据库用可重复的导入步骤，不让表 ID 或行顺序改变公开 ID。

- 从项目根运行 `node docs/contracts/check-flight-roundtrip.mjs` 检查 fixture 结构和关键不变量。
- 后端启动并加载 fixture 后运行 `node docs/contracts/check-flight-roundtrip.mjs http://127.0.0.1:<实际端口>/api/v1`（将端口替换为数字），断言真实 HTTP 请求、排序、分页、币种、错误和选中报价。
- 浏览器切到同一个 HTTP 服务，点首个去程 → 第二个返程，并监看请求：return 传 `selectedOutboundId=leg-out-a`，详情请求 `offer-direct-b`。界面必须显示 **$360**；刷新保持报价 ID 和总价，返回时保留去程和查询，改日期重置选择并显示空态。不能只验截图。
- 至少再跑一次同一浏览器流程的 mock 版。HTTP 未运行或仅通过 mock 时，不标三层联调通过。

## 扩展场景

下表是 **合成测试数据**，不是 Google 实际票价或已经通过的系统测试。它们是扩展场景定义，尚未整理成可运行种子。先跑上述 S01–S12，再按需扩展 F/E/H/R，不用为三个实现分别维护样例。

## 共享数据

- 地点：PVG、HKG、TPE、LAX、SFO 为机场；`city-hkg`、`city-sfo` 为城市。城市匹配其下机场。PVG/HKG/TPE 为 UTC+08:00。旅客 1 成人，其余 0，舱等 economy。
- 金额单位均为 USD 分；航班下表报价都是两腿的往返全程总额。都用 2027-01-07 出发、01-14 回程；AB 为虚构航空公司代码，只用于本项目。数据公司若使用真实机场代码也不代表票价真实。

| offerId | 去程腿 ID / 航段 | 返程腿 ID / 航段 | 金额 | 分数 | 随身行李 |
|---|---|---|---:|---:|---|
| offer-direct-a | leg-out-a / PVG 09:15 → HKG 12:15 | leg-back-a / HKG 14:00 → PVG 17:00 | 31600 | 91 | 1 |
| offer-connect | leg-out-b / PVG 08:00 → TPE 10:00；TPE 12:00 → HKG 14:00 | leg-back-b / HKG 16:00 → PVG 19:00 | 28000 | 79 | null |
| offer-direct-b | leg-out-a / 和第一行同一去程 | leg-back-c / HKG 18:00 → PVG 21:00 | 36000 | 90 | 1 |

共享去程若在数据库为避免共享表而存多份，公开腿 ID 仍必须相同；物理主键可用 (offer_id, position)，公开 leg ID 单独列。这样两报价可用同一选择 ID 找到，不因物理表结构改变契约。

- Explore：`dest-hkg` → city-hkg；固定和灵活两种日期条件都可覆盖上面票；第 4 个从未报价的日期不额外造结果。
- 住宿：`hotel-demo-01`（城市 city-hkg、rating 4.2、class 4、有 wifi），1 月 7–9 日，2 成人、1 间可用，费率 24000 总价／12000 每晚。 `rental-demo-01`（同城、house、rating 4.6、2 卧、1 浴、4 人、有 kitchen 和 wifi），相同日期，2 成人，34000 总价／17000 每晚。1 月 9–10 日无两套资源的费率；两条仍有静态详情和不同 ID。

## 请求 JSON 样例

`POST /api/v1/flights/search`

```json
{
  "tripType":"round_trip",
  "legs":[
    {"origin":{"kind":"airport","id":"PVG"},"destination":{"kind":"airport","id":"HKG"},"departDate":"2027-01-07"},
    {"origin":{"kind":"airport","id":"HKG"},"destination":{"kind":"airport","id":"PVG"},"departDate":"2027-01-14"}
  ],
  "travellers":{"adults":1,"children":0,"infantsInSeat":0,"infantsOnLap":0},
  "cabin":"economy",
  "currency":"USD",
  "filters":{"maxStops":0},
  "sort":"best"
}
```

本例预期 results.items 只有 `offer-direct-a`；`minPrice={"amountMinor":31600,"currency":"USD"}`。响应形状见 API 表；下一段是该列表项的完整示例，亦是对应详情接口响应。

```json
{
  "id":"offer-direct-a",
  "legs":[
    {"id":"leg-out-a","durationMinutes":180,"stops":0,"segments":[
      {"id":"seg-out-a","origin":{"kind":"airport","id":"PVG"},"destination":{"kind":"airport","id":"HKG"},"departAt":"2027-01-07T09:15:00+08:00","arriveAt":"2027-01-07T12:15:00+08:00","marketingAirlineCode":"AB","operatingAirlineCode":null,"flightNumber":"AB101","aircraft":null,"cabin":"economy","emissionsKg":null}
    ]},
    {"id":"leg-back-a","durationMinutes":180,"stops":0,"segments":[
      {"id":"seg-back-a","origin":{"kind":"airport","id":"HKG"},"destination":{"kind":"airport","id":"PVG"},"departAt":"2027-01-14T14:00:00+08:00","arriveAt":"2027-01-14T17:00:00+08:00","marketingAirlineCode":"AB","operatingAirlineCode":null,"flightNumber":"AB102","aircraft":null,"cabin":"economy","emissionsKg":null}
    ]}
  ],
  "totalPrice":{"amountMinor":31600,"currency":"USD"},
  "bestScore":91,
  "carryOnIncluded":1,
  "checkedBagsIncluded":null,
  "emissionsKg":null,
  "fareOptions":[]
}
```

## 联调断言

| 用例 | 动作 | 必须看到 |
|---|---|---|
| F01 | 移除 filters，best → cheapest | 2 个去程组；best 首条 direct-a；cheapest 首条 connect；两次最低价均 28000 |
| F02 | 打开直飞 / 展开报价详情 | 仅 direct-a 代表去程组；详情 ID 不变且仍显示两腿；收起不改变查询和阶段 |
| F03 | 直飞条件下选择 leg-out-a，进入 return | direct-a、direct-b 两个返程组合；不存在或不兼容的选择报 409；one_way 发 return 报 400 |
| F04 | 出发改为 1 月 8 日且保持合法日期；或直读不存在的报价 ID | 前者 200+空数组、total=0、minPrice=null；后者 404；倒序日期 400 |
| F05 | Date grid 取去程 7–8 日、返程 14 日，无筛选 | 7 日×14 日为 28000；8 日×14 日为 null；cheapest 和价格工具没有写死 31600 |
| E01 | Explore 卡片、地图、详情再去 Flights | 默认卡片和地图 dest-hkg 都是 28000 USD；设最多 0 经停或最少 1 件随身行李后，都变 31600 USD；新标签的航班搜索保留原条件 |
| H01 | Hotels 搜香港入住 7–9 日、2 人 / 1 房 | 只回 hotel-demo-01，View prices 用同 ID 同查询。改到无报价日后，详情仍有内容而 rates=[]；不得回旧价 |
| R01 | Rentals 同日期，house + kitchen + 最少2卧 | 只回 rental-demo-01；点详情默认 Overview，切换 Prices 用同 ID 金额，返回保留筛选；加没有的设施后为空 |
| I01 | 一秒内依次搜索 7 日、8 日，旧请求晚返回 | 界面最终仍是 8 日空结果；mock 与 HTTP 两端用同一服务接口复跑 |
| I02 | 给价格加 limit 或分页 size=1；尝试不支持的 EUR | minPrice 不随页变；不支持的 EUR 明确 400，不能把旧金额重新贴币种 |

## 合入前

1. 数据库比对 ID、航段顺序、缺值、金额单位、日期范围及 JOIN 不会重复报价。
2. 后端无浏览器运行上述测试；前端先用 shared mock，再拔掉 mock，切真 HTTP 重跑一次。UI 与参考站细节仍由既有逐页 QA 负责。
3. 每一项记录实际结果及启动版本；没有运行过的一律不标通过。

## Explore 目的地问答验收

| 用例 | 动作 | 预期 |
|---|---|---|
| E02 | 从 Explore 打开香港详情，在 What people ask 切换 Getting around，再展开两条 | All 初始收起，分类命中后按原顺序显示，两条可以同时展开。切回 All 后收起问题。分类和展开不触发新详情请求。 |
| E03 | 展开有来源和无来源的问题，点击来源和搜索链接 | 有来源的条目显示对应来源标题和 HTTPS 目标。无来源仍显示答案和独立的 Google 搜索链接。来源和搜索都在新标签打开。 |
| E04 | 切换到另一目的地，或读取没有问答的旧库 | 问题来自新城市。没有问答时详情返回 `faqs: []`，问答区隐藏，页脚仍显示。 |
| E05 | 使用固定日期、币种或人数不同但均有报价的查询读取同一目的地 | `faqs` 中的 ID、顺序、分类和内容一致。 |
## 日期、选择恢复与币种

| 用例 | 输入 | 预期 |
|---|---|---|
| F06 | 另设同日例：去程 12:15 +08:00 落地，候选返程 14:00、11:50、12:15 +08:00 | 只接纳 14:00；若仅有另外两条，合法查询返回 200 + 空；退到日历前一天则报 400 |
| F07 | `leg-out-a` 可用两班返程，分别选 direct-a／direct-b，再 Back | 两条全程总价分别 31600 和 36000 USD 小单位；选择 direct-b 的行程为 36000；返回到返程仍保留选中的去程、原条件；只展开不改变选择 |
| F08 | 已选后换日期，再直用旧去程腿请求返程 | 界面回到出发结果并清除两个 ID；若绕过前端直接提交不兼容旧选项则 409 |
| C01 | 31600 USD 小单位换成 CNY/TWD；返程同一报价 | CNY 227520；TWD 1011200。界面切换币种时重查，不能写成原数值换符号；其他行与最低价使用同币种 |

## 住宿列表、详情与页签

| 用例 | 动作 | 预期 |
|---|---|---|
| H02 | 从同一筛选过的酒店列表选 View prices，再切 Location；复制相同 ID 和查询的直达链接 | Prices 默认选中，之后 Location 可直达；同一 ID 与 StayQuery，不因切 tab 增加详情请求；从列表进入关闭后恢复列表；直接访问的回退按相同查询打开列表 |
| H03 | 某酒店 photos 为 room:p2@2、exterior:p1@1，nearby 中只有 airport，review topics 有 cleanliness；Photos 打开 p2 再关闭 | 稳定顺序 p1/p2；分组只分不复制；关闭仍在 Photos、焦点回触发点；Location 显示 airport 不显示空分类；按主题请求同一住宿的评论；分页不跨住宿、不重复记录 |
| R02 | 选租赁详情、确认 Nearby places，再切 Prices 改日期到无报价 | 默认 Overview；Nearby places 和地图留在 Overview；仅改日期重取，返回空 rates/null、不会显示上一次价格；不能误返回 404 |

## F09 行程报价展开

| 用例 | 动作 | 预期 |
|---|---|---|
| F09 | 选择同一去程的第二个合法返程，刷新并展开剩余报价，再收起 | 已选组合 ID 和总价不变；展开前两条按 totalPrice、id 排序，更多报价按同一顺序，关闭后仅剩前两条。选中组合无报价时显示空态；不伪造或提交付款 |

## E04 Explore 联盟到航班结果
- 课程样例：种子 CX=oneworld，9C 未分配联盟。仅选 oneworld → Explore 香港卡和同站 View flights 新标签；`ExploreQuery.filters.allianceCodes=["oneworld"]` 原样进入 `FlightQuery.filters`，合法种子结果仅 CX。联盟关系来自 `airline_alliances`；不在两张页面各写一张成员表。
- 同时选 CX/9C 航司组中的 9C（单独勾选 Spring）与 oneworld → 组间 AND，没有候选，返回 200 空列表；Clear 仅重置航司和联盟，两字段省略或空数组，不清其他筛选。选项列表由标准 `/filters/explore` 返回；联调前本地 URL 用逗号串，API 仍用数组。

- 二次筛选：Flights 的二次航司候选须在当前已匹配报价中出现；可选航司少于两家时可隐藏控制。清除继承筛选要更新可分享 URL，同时保留起终点、日期与舱等；重新打开同一 URL 不应恢复已清除条件。

## H04 住宿排序、缺值与分页
同城合成住宿：`stay-a` 每晚 12000、评分 4.2、评论 20；`stay-b` 每晚 11000、评分 4.2、评论 10；`stay-c` 每晚未知、评分未知、评论 0。未设价格上限时，默认 relevance → a/b/c；price_asc → b/a/c；rating_desc → a/b/c；reviews_desc → a/b/c（0 已知）；把 c 的评论改为 null 仍排最后。price_asc + pageSize=1 的第 1、2 页分别是 b、a，total 始终为 3。按响应排名断言，不要求 Mock 与 HTTP 分别维护数据。

**H05 住宿价格边界**：用 H04 同一组住宿设 USD 最低 11000、最高 12000，a、b 都命中，c 无价不命中；只设最低 12000 时 a 命中、b/c 不命中；最低 12001 + 最高 12000 报 400、field=filters.minNightlyPrice。

## 航班筛选与可选详情

使用 F01 数据：USD 31600–36000 包含两端、不包含 28000；去程阶段同一去程只显示最低组合，指定去程后的返程阶段可返回两条。最低 36001、最高 36000 返回 400。选中转机场 TPE 只命中 offer-connect。倘若去程窗口是 09:15–10:00，09:15 命中；若窗口截止 09:15 则不命中。缺少航站楼、座位空间、退改信息的样例不得显示为有值或免费。

**H06 评论分页**：同一住宿有 6 条演示评论，详情返回前 5 条和 reviewTotal=6；查看更多请求 page=2、pageSize=5，只追加第 6 条。筛选评论主题后从第 1 页开始，不保留其他主题的评论；无匹配显示空态。

## 航班筛选扩展验收

| 场景 | 预期 |
|---|---|
| 默认查询及 opt-in facets | 无 opt-in 时保持原响应；启用后对同一查询更改页大小或筛选上限，facets 不随当前结果页缩小。 |
| 托运行李 | 仅保留已知额度达到门槛的报价，取值为零等同未限制。 |
| 中转时长 | 跨时区使用绝对时刻，命中上下界保留。区间反向返回 400。直飞保留。 |
| 前端回归 | 在 Bags 和 Connecting airports 应用新条件后，搜索请求和 URL 含对应字段。刷新恢复已选条件。 |
| RTF01 | SQLite demo 上海 PVG 到香港 HKG，2027-01-07 至 2027-01-14，1 名成人经济舱。选 sim-leg-HKG-2027-01-07-out 后返回同去程的 6 个组合，含直飞、跨日、中转和独立出票。查看更多、排放筛选与排序保持所选去程，展开选中后按完整报价 ID 进入行程；最低总价仍为 USD 156。 |
