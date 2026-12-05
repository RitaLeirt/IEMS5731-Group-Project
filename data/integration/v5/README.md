# IEMS5731 亚洲联调数据库 V5

数据版本 `5.0-asia-prd-db`。本分支基于团队 `integration/local` 提交 `7598acec07d391ca1c0f65cd66138b85ffdc685e`。包含完整 V5 数据库、已接入的 Node 联调代码、生成器和验收证据。

## 还原并运行

在仓库根目录执行 Python 3.11+。还原脚本自动验证 SQLite 的 SHA-256。

```sh
python3 data/integration/v5/restore.py
TRAVEL_DB=data/integration/v5/travel-demo-v5.sqlite node backend/server.mjs
```

Windows PowerShell 使用同一个脚本和数据库路径。

```powershell
py -3 data/integration/v5/restore.py
$env:TRAVEL_DB = "$PWD/data/integration/v5/travel-demo-v5.sqlite"
node backend/server.mjs
```

服务默认监听本地 8080 端口。需要调试写入时，将 `TRAVEL_STATE_DB` 指向另一份可写 SQLite 副本，并用至少 16 字符的 `X-Demo-Session`。保留的 `v5-course-synthetic-` 会话只作为可核验演示种子。生产前端和部署接入、地图供应商及约定的坐标转换另行联调。

## 验证和重建

```sh
python3 data/integration/v5/verify_sqlite.py data/integration/v5/travel-demo-v5.sqlite --branch data/integration/travel-demo-simulated.sqlite
node data/integration/v5/verify_node.mjs data/integration/v5/travel-demo-v5.sqlite .
```

还可以从团队基线库、原交付的 V4 SQLite 和本目录的公开机场快照重建。

```sh
python3 data/integration/v5/extend.py --branch data/integration/travel-demo-simulated.sqlite --v4 /path/to/IEMS5731_Explore_v4.sqlite --airports data/integration/v5/airports.csv --output fresh.sqlite
```

逐项结果见 [验收报告](ACCEPTANCE.md)。原始测试记录及哈希收录在 [evidence](evidence)。

## 数据来源

航班日期、供应商、库存、价格、行李、房源规则、评论、照片和天气是课程演示数据。V4 提供一部分亚洲地点、行程、合成住宿和月度气候。对于新增组合，继续使用这些已验证的机场、时区与航段。航段地理只使用有公开登记的亚洲机场，不创建虚构机场代码。

- 机场采用 OurAirports 的公共领域数据。城市沿用 GeoNames CC BY 4.0，清单保留来源；约束中的亚洲大陆标记来自机场公开目录。 [OurAirports](https://ourairports.com/data/) · [GeoNames](https://download.geonames.org/export/dump/readme.txt)
- 从航司官网核对春秋航空的 `9C` 代码。PRD 指定的 `9C 8715`、时刻、机型、票价与行李为教案场景。 [Spring Airlines](https://en.ch.com/pages/help/9C)
- Google Flights 和 Hotel Center 的公开说明明确面向合作伙伴。未获得可入库的实时航班、供应商报价或住宿内容数据。项目只采用虚构商业数据。 [Flights Partner](https://developers.google.com/travel/flights) · [Hotel OAuth](https://developers.google.com/hotels/hotel-prices/dev-guide/api-auth)
- Open-Meteo 的历史实况可以独立作来源参考。新版页面读取的是课程模拟天气和热度，区分于原始 V4 开放观测。 [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api)

## 本次接口对应

| 数据或动作 | 团队接口或表 | 本次验收 |
| --- | --- | --- |
| 家庭、两类婴儿、全部舱位和多程 | v1_offers、v1_offer_legs、v1_segments，POST /flights/search 和 POST /flights/offers/:id/validate | 正式库的 A14/A15，航班编号和三档附加票规，USD/CNY |
| 目的地和价钱 | POST /explore/search 与 POST /explore/destinations/:id/detail | 详情另回 flightCriteria，保留同一币种和筛选。单程时 returnDate 为 null |
| 日历和模拟历史 | prd_daily_prices、prd_price_history；GET /calendar/prices、/flights/price-calendar、/flights/date-grid、/flights/price-graph、/price-history | 真实 110 天 HTTP 样本、同旅客业务键、同查询最小价格。历史使用模拟观察日期 |
| 住宿栏目与筛选 | stay_profiles、stay_provider_rates、stay_reviews、stay_photos、stay_nearby_places、integration_stay_rules、integration_rental_filter_options | 两家供应商、期内价格、五组素材、正文、规则、库存边界、PRD 设施和房型枚举 |
| 本地状态 | prd_sessions、prd_tracks、prd_saved、prd_feedback、prd_events、prd_idempotency | 10,001 个隔离会话样例，HTTP 实写、重启、幂等与跨会话取消 |
| 原站及其他前端接入 | 宝贵的是保留团队原路径与金额；PRD 的全部接口外观、正式 UI 和合规地图仍需团队验收 | 见逐项验收，不以数据验收替代 |

## 已知范围

亚洲真实航线对应目的地的数量和不同航司字典基数单独统计。Explore 的“出发地 × 目的地 × 出发周”业务键超过一万组。如单项要求超过一万个不同可飞城市，本交付仍未达标。PRD 原始 ≥12 个 Explore 目的地合格。系统以原 SQL 权威库存为准，有些搜索正常为空。坐标以活跃分支 WGS84 为保存基准，PRD 所要求的正式合规地图转换和显示还需供应商接入并实测。
