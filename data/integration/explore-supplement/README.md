# Explore V5.1 数据契约补充

按 `integration/local` 的 `ae9d4bf` 实现第 3–7 项，复用 `data/explore-v5` 的 `aab4c61`。输入的 V5 SQLite 可直接从原分支的压缩包还原。

## 字段来源

| 项目 | API 核验及入库口径 |
| --- | --- |
| 3 · 目的地问答 | Google Explore 问答未找到同口径公开 API。Wikivoyage 提供旅行指南，页面可打开，本机 Action API 样本超时，字段亦无 Explore 题序和分类。问答使用项目原创英文教学内容和现有城市、机场、时区资料。香港和东京三题的可选来源逐页核对，链接指向问题所对应运营方或旅游部门的内容。DTO 对所有问答标记 `isSimulated: true`。 |
| 4 · 住宿总数 | `stayTotals` 来自实际本地酒店和短租搜索的 `total`。复用目的地、入住退房、旅客、币种和原搜索的资格规则，每类只取前三个预览。缺少有效入住期间的详情返回两个 0。 |
| 5 · 月温度 | 复用仓库里可对应同一城市 ID 的 2016–2025 年气象聚合，来源为 Open-Meteo ERA5 及 NASA POWER MERRA-2。其他城市使用 Open-Meteo ERA5 免费历史 API，已实测同时返回日最高与最低摄氏温度。补充批次使用 2025 年全年逐日数据，分别对日高与日低按月取均值。2025 年的样本期与旧数据的十年统计期均逐行保留。Open-Meteo 气象数据按 CC BY 4.0 署名。 |
| 5 · 月热度 | 复用 V5 的独立教学模拟热度，库内保留模拟标记与规则来源。Google Trends alpha 属于搜索兴趣 API，统计对象与 Explore 目的地旺淡季不同。API 将低、中、高及未知映射为 1、3、5 和 null。 |
| 6 · 固定行程历史 | Google Flights 公开技术文档面向合作伙伴接入。未取得可查固定行程、同一旅客和筛选的逐日最低报价历史。模拟器按同条件对航班候选计算每个历史观察日的全程最低总价，保留采集空档。最新观察日锚定既有同查询模拟报价。原航线历史与日期网格继续走各自路径。 |
| 7 · 跳转地址 | Expedia Rapid 住宿可售样本未签名请求返回 401，签名链接会过期。课程报价使用按真实本地费率 ID 连接的 HTTPS 演示确认页。页面显示模拟供应商、房源、适用日及基准费率。可售费率缺少有效 URL 时省略 `bookingUrl`。 |

来源链接

- [Wikivoyage 香港指南](https://en.wikivoyage.org/wiki/Hong_Kong) · [MediaWiki API](https://www.mediawiki.org/wiki/API/en)
- [Star Ferry](https://www.starferry.com.hk/en/service) · [MTR](https://www.mtr.com.hk/en/customer/tickets/tf_index.html) · [GO TOKYO](https://www.gotokyo.org/en/plan/airport-access/index.html)
- [Open-Meteo 历史天气](https://open-meteo.com/en/docs/historical-weather-api) · [Open-Meteo 配额与 CC BY 4.0](https://open-meteo.com/en/pricing) · [NASA POWER 日数据](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)
- [Google Trends alpha](https://developers.google.com/search/apis/trends) · [Google Flights 合作规范](https://developers.google.com/travel/flights) · [Expedia Rapid 住宿报价及链接授权](https://developers.expediagroup.com/rapid/lodging/shopping/about-shopping-api)

## 还原、运行与核验

使用 Python 3 和 Node 22.13+，从仓库根目录运行。生成器读取已保存的天气快照，可以完全离线执行。重新采集时，`fetch-weather.py` 使用 Open-Meteo 免费配额和批次缓存，保留聚合 CSV 及可追溯的单地点 API 查询。

```sh
python3 data/integration/v5/restore.py
python3 data/integration/explore-supplement/seed.py \
  data/integration/v5/travel-demo-v5.sqlite \
  data/integration/explore-supplement/travel-demo-v5-supplement.sqlite
TRAVEL_DB=data/integration/explore-supplement/travel-demo-v5-supplement.sqlite node backend/server.mjs
```

已有 V5 文件时从第二条开始。用不同输出名生成版本。生成脚本写入同目录临时文件，校验外键后才发布输出。

```sh
node data/integration/explore-supplement/verify.mjs \
  data/integration/explore-supplement/travel-demo-v5-supplement.sqlite \
  data/integration/v5/travel-demo-v5.sqlite
```

### 本机 HTTPS 跳转

报价地址缺省使用 `https://127.0.0.1:8443`。验证脚本使用临时本机 TLS 证书，直接访问演示报价页。联调时用团队已有的本机 TLS 证书和私钥启动以下命令。证书应包括 `127.0.0.1` 的 IP SAN，浏览器需信任相应证书。若已配置另一个项目控制的 HTTPS 入口，生成时可通过 `--booking-origin` 设置，配套服务需映射同一 `/demo-booking/:rateId` 路径。

```sh
node data/integration/explore-supplement/booking-demo.mjs \
  data/integration/explore-supplement/travel-demo-v5-supplement.sqlite cert.pem key.pem
```

价格历史可用 `POST /api/v1/flights/price-history` 重跑。演示观察窗口结束于 2026-12-04。空日期按契约省略。改变有效筛选、舱等、出行日、机场或旅客人数会查对应历史键。可用范围以 `flight_price_history_queries.criteria_json` 为准。金额筛选记录原始币种，调整纯显示币种时历史返回值做统一换算。

[验收记录](../../../docs/changes/archive/2026-12-05-explore-data-supplement.md)
