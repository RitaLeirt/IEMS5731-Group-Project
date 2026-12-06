# Explore 亚洲模拟演示库

> 历史记录。当前可运行的数据库、启动方式和打包方法见[联合演示数据说明](2026-12-06-unified-demo-data.md)。

现用演示库为 [travel-demo-simulated.sqlite](../../data/integration/travel-demo-simulated.sqlite)。演示内容仅含亚洲目的地，同一库内含 USD/CNY 固定往返样例。原始 V3 数据可通过 Git 快照复现。报价、供应商、评论、住宿内容、示意图片和新增城市的月度气候为模拟数据。

## 启动与复跑

在 `IEMS5731-Integration` 目录用 PowerShell 启动，然后打开 [Explore](http://127.0.0.1:5199/explore)。默认读取亚洲演示库。

```powershell
npm.cmd start -- --source=sqlite --profile=demo --port=5199
```

[生成脚本](../../scripts/generate-demo-db.mjs) 从 Git 固定的 V3 快照重建并校验完整性。缺少 Git 历史时，可在输出路径之后加原始 V3 SQLite 路径。生成器只写新文件。

```powershell
node scripts/generate-demo-db.mjs data/integration/travel-demo-simulated-rebuild.sqlite
```

## 覆盖与验收

- 默认 Explore 从上海浦东出发、1 位成人、经济舱、灵活 1 周。列表与地图的可视区域会影响屏幕上实际显示的卡片，接口共返回 32 个亚洲目的地，覆盖 19 个国家和地区。除东京、首尔、曼谷、新加坡、吉隆坡、河内、马尼拉、巴厘岛等已有地点，新增新德里、加德满都、科伦坡、暹粒、万象。
- 核对了浦东、虹桥、香港、深圳和广州出发，以及浦东 2026 年 12 月至 2027 年 5 月逐月的 1 周和 2 周查询。另查浦东 1 成人加 1 儿童、2 成人加 1 儿童。HTTP 共核验 567 次卡片入口，覆盖 39 个不同城市。每次均使用卡片原条件核对通用机票、具体报价与三种价档、日期与价格，以及六间有价住宿。
- 逐间请求浦东默认 32 个城市的 192 间房源详情和评论。名单与详情总价一致，每间有设施、两张原创示意图、评论、附近地点和至少两家模拟供应商。生成器另外检查每组入库的可售往返日期下，对应城市每间房源当日都有两条报价。
- Chrome 实际从 **Explore → 曼谷 / 万象** 点击进入具体报价和通用机票，并打开日期网格、酒店和短租列表，进入详情核对两条报价、评论和图像解码。HTTP 与 Chrome 均使用项目的 Node handler 和 SQLite，经测试命名管道连接。
- SQLite 完整性检查为 `ok`，外键检查零异常。原 V3 SHA-256 未变，fixture 行逐表一致。固定报价 `offer-direct-b` 仍为 **US$360 / CN¥2,592**。非亚洲城市、机场、航班、住宿已从交付副本移除。

## 可重复演示

统一从 Explore 选上海浦东、USD、1 位成人、经济舱和灵活 1 周。下列两城默认均为 **2026-12-11 至 2026-12-18**。

| 城市 | 航班 | 酒店与短租 |
| --- | --- | --- |
| 万象 | US$227 起。选 `sim-leg-VTE-2026-12-11-out`，两班返程总价为 US$227 和 US$245。改至 12-19 为 US$248。 | View hotels、View rentals 各有 3 间，均可打开价格、评论和图片。代表房源 `stay-vientiane-hotel-1` 与 `stay-vientiane-vacation_rental-1`。 |
| 东京 | US$158 起。仅直飞 US$167 起，同一去程晚班返程 US$185。12-11 去、12-17 回为 US$176。 | 按 7 晚，`stay-tokyo-hotel-1` 最低 US$546，`stay-tokyo-vacation_rental-1` 最低 US$679。 |

正常空态可手选东京 **2026-12-13 至 12-20** 测航班无报价，或将住宿入住和退房改到 **2027-06-05 至 06-12** 测无报价。自选日期、航线、舱位或乘客组合超出演示库存时，仍可能出现正常空结果。
