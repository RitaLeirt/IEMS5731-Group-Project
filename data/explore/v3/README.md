# Explore 课程数据库 V3

本目录发布数据版本 `3.0-contract-v1`，对应前端契约提交 `3b104d9d0aa8d3a40176a1d97633a8c903077938`。如需在其他分支复现同一版，使用本次数据提交的 SHA 固定版本。旧版归档基于 `0a653e4bfeb6ede079ca7e0a0443eb996e162158`，由原本地交付包保留。 [团队 API 契约](../../../docs/contracts/03-api-contract.md) · [联调验收](../../../docs/changes/2026-12-05-explore-dataset-v3.md)

## 文件

| 路径 | 用途 |
| --- | --- |
| `data/explore.sqlite` | SQLite 完整数据库。用 `SHA256SUMS` 检查文件 |
| `data/csv/`、`schema.sql` | UTF-8 按表 CSV 和 SQLite 建表语句。CSV 空字段回导为 SQL NULL |
| `field_api_audit.csv`、`contract_field_map.csv` | 逐字段原站/API 核验、开放数据来源及 237 项新版字段映射 |
| `v1_demo_queries.sql` | 去返报价 ID、两人往返总价及住宿费率的查询示例 |
| `tools/api_v1.py` | 基于 SQLite 的只读本地 `/api/v1` 参考服务 |
| `tools/verify.py`、`tools/check_demo_http.py` | 数据、CSV 回导与本地 demo HTTP 验收 |

## 数据口径

- `demo` 有 6,480 条模拟航班报价，按 1 位或 2 位成人存档，包含上海浦东、上海虹桥、香港、深圳和广州，源自 3,240 条基础报价。`fixture` 独立保留团队共享的两条固定日期往返样例。
- 往返报价是同一查询人数的全程总价。返程候选保留共用去程腿 ID，选中结果使用完整报价 ID。价格以整数小单位传输，API v1 用演示汇率 1 USD = 7.20 CNY = 32 TWD。
- 酒店和民宿有 4,512 条按入住／退房匹配的模拟费率，无适用费率时返回空值。评分、评论数和库存也是演示数据。真实开放地点名称、坐标和来源独立保存。
- `destination_months` 内有 600 条 2016–2025 年气象再分析聚合记录，包含 72 条 Open-Meteo ERA5 和 528 条 NASA POWER MERRA-2。热度和旺淡季独立模拟。Explore v1 月温度字段按课程契约留空。

## 运行与验证

在本目录运行。Python 使用标准库。Node.js 20+ 用于执行小组共享的 HTTP 校验器。

```bash
shasum -a 256 -c SHA256SUMS
python3 tools/verify.py
python3 tools/check_demo_http.py
sqlite3 data/explore.sqlite < v1_demo_queries.sql
python3 tools/api_v1.py --profile demo --port 5752
```

使用仓库往返样例时，从一个终端启动 fixture 档，再在另一个终端运行检查。

```bash
python3 tools/api_v1.py --profile fixture --port 5753
node ../../../docs/contracts/check-flight-roundtrip.mjs http://127.0.0.1:5753/api/v1
```

目录内保留同一份 `tools/flight-roundtrip.fixture.json` 和校验器，便于单独下载使用。该服务监听本机回环地址。本次 Git 分支提交数据及参考服务，前端接入补丁随本地 V3 ZIP 单独交付。多城市、含儿童或婴儿的报价、真实供应商报价及可读住宿评论缺少种子。

## 开放来源与署名

- 机场为 OurAirports 公共领域数据。城市与时区来自 GeoNames，按 CC BY 4.0 署名。 [OurAirports](https://ourairports.com/data/) · [GeoNames](https://download.geonames.org/export/dump/readme.txt)
- `open_stay_properties` 中的 49 条 OpenStreetMap 地点数据归 © OpenStreetMap contributors，适用 ODbL 1.0，来源及许可随记录提供。香港另外 3 条来自香港特别行政区政府民政事务总署，经空间数据共享平台和 DATA.GOV.HK 提供。 [OpenStreetMap 署名与许可](https://www.openstreetmap.org/copyright) · [香港持牌酒店和宾馆数据集](https://data.gov.hk/en-data/dataset/hk-had-json1-licensed-hotels-and-guesthouses) · [DATA.GOV.HK 使用条件](https://data.gov.hk/en/terms-and-conditions)
- 历史逐月资料为源数据聚合值。Open-Meteo／ECMWF ERA5 数据依 CC BY 4.0。其余使用 NASA POWER／MERRA-2。 [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api) · [Open-Meteo 使用条件](https://open-meteo.com/en/terms) · [NASA POWER](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)
- `fx_rates` 保留旧版 ECB 历史快照，和 `v1_fx` 演示汇率分开。`destination_images` 逐条记录 Wikimedia Commons 封面链接、作者及许可。 [ECB](https://data.ecb.europa.eu/help/api/data) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:API/MediaWiki)
