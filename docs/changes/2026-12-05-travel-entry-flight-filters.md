# Travel 入口与航班筛选联动

**当前状态**　入口重定向、联盟继承与清除、往返选择保留已桌面复测。不同航线与直飞组合待覆盖。

## 问题与目标

打开 Travel 根入口时应进入 Flights，Explore 保持可独立进入。Flights 的航司候选随路线、经停条件及继承的 Explore 筛选变化；清除继承条件后应恢复兼容候选。

**范围**　两条入口及模拟航班筛选。真实完整报价联调见[往返契约 spec](2026-12-05-flight-roundtrip-contract.md)。

## 验收

| 入口与初始状态 | 操作与预期 | 实际结果及证据 | 结论 |
| --- | --- | --- | --- |
| 新标签打开 Travel 根入口 | 原站跳到 Flights；本地 `/` 与 `/travel` 进入 `/flights`，页头仍可进入 Explore | 12 月 5 日桌面记录原站跳转与本地两入口。07:00 再开本地根地址，出现 Find flights。[06:00 与 07:00 走查](../qa/2026-12-05-final-review.md) | 通过 |
| Explore 选 Oneworld，香港详情 | 点 View flights，新标签和刷新后保留联盟；只有一家时隐藏无用的二次航司下拉 | 06:00 两条都是 Cathay，二次下拉隐藏，刷新后保留。[过程证据](../qa/2026-12-05-contract-flow-evidence.md) | 通过 |
| 航班结果继承联盟 | Clear Explore filters 应去掉 alliance，保留日期和目的地；刷新后联盟不复现 | 06:00 桌面清除后恢复 Spring 等候选，URL 和刷新结果符合预期。[走查](../qa/2026-12-05-final-review.md) | 通过 |
| 清除条件后的航班结果 | 展开航段、选去程、选返程、刷新，保留对应 ID | 桌面实点并重载，URL 保留 `out/back`。[走查](../qa/2026-12-05-final-review.md) | 通过 |
| 不同航线及 Nonstop 组合 | 切换经停后只保留符合筛选的航司，清除后恢复 | 现有证据覆盖香港联盟样例，缺逐组断言 | 未测 |

## 实际改动

将本地两个根入口统一至 Flights，按兼容结果计算航司候选，清除继承条件时同步更新 URL。

## 遗留项

- 补测其他航线的 Nonstop 组合、清除前后的空态和候选恢复。

## Flights 结果页筛选与录入控件

参考案例为芝加哥至洛杉矶往返。All filters 滚动到底后还有 Separate & self-transfer tickets。单独面板包括 Stops、Airlines、Bags、Price、Times、Emissions、Connecting airports、Duration。Airlines 含联盟和航司列表，Times 按去程与返程分开，中转机场面板还包含停留时长。

### 现有契约可复用

- Stops 使用 maxStops。Airlines 使用 airlineCodes 和 allianceCodes 支持多选。Bags 使用 minCarryOn。Price 使用带币种的 maxPrice，并保留已有 minPrice。Times 使用按航段索引和出发／到达事件定义的 timeWindows。Duration 使用 maxDurationMinutes。Connecting airports 使用 connectingAirportIds。
- 地点联想使用 Place。名下机场和城市地点均可查询，当前结果表单每端保存一个 PlaceRef。
- 去程／返程共用两个月日期面板，使用 POST /flights/date-prices 返回的按日期报价。价格仍是所选旅客的总价。

### 待确认的契约扩展

| 能力 | 需要补充的数据或规则 |
| --- | --- |
| Economy 排除 Basic | 在价档添加明确的产品等级，并定义搜索按哪些价档筛选及如何重算最低价。 |
| 托运行李筛选 | 使用已有价档的 checkedBagsIncluded，新增搜索条件，并确认同一报价的行李需求是否必须由同一价档同时满足。 |
| 排放 | 每航段或行程的 CO₂e、比较基准和缺值规则。仅在基准定义稳定后提供低排放筛选和排序。 |
| 中转时长 | 提供可靠的时区／UTC 信息或直接提供相邻航段的中转分钟数，定义多次及往返中转的范围匹配规则。 |
| 独立出票／自行转机 | 提供可判定的行程标记及未知值的处理规则，再加入筛选。 |
| 完整筛选选项 | 航司、机场与价格和时长区间应基于完整候选集。当前中转机场在缺少 API facet 时仅取已加载报价和已选机场。 |
| 地点树与多机场 | 城市关联机场、展示所需地区与距离，以及同时枚举多个出发或到达机场的搜索查询语义。 |

上述扩展尚未变更运行时 API。当前面板仅提交现有契约支持的条件。

### 已落地的筛选扩展

托运行李、中转时长和完整候选聚合已接入演示库与前端。正式字段、边界和仍需补种子的数据见 [数据模型](../contracts/02-data-model.md) 与 [API 契约](../contracts/03-api-contract.md)。本次未改动 SQLite 数据文件。
