# IEMS5731 本地联调版

在此独立目录运行 React 源码。Node 在同一端口处理 `/api/v1`，默认只读打开 [亚洲演示 SQLite](data/integration/current/manifest.json)，选择 `demo` 数据集。启动需要 Node 22.13 或更新版本。本机实测 Node 24.13 和桌面 Chrome。

```powershell
npm.cmd start
```

打开 http://127.0.0.1:5173 。同一个 SQLite 内置固定往返验收数据。重跑 US$360 样例时，可以开独立端口使用 fixture 数据集。

```powershell
npm.cmd start -- --profile=fixture --port=5174
```

`npm.cmd start -- --source=json --profile=fixture` 可单独运行 JSON 回归样例。`--port` 可选择其他本地端口。临时替换数据库可设置 `TRAVEL_DB`。读取失败时，前端可重试。

## 回归

```powershell
npm.cmd test
```

在新工作副本先运行 `npm install`。浏览器测试优先使用 Playwright 安装的 Chromium，其次使用本机 Chrome。两者均未安装时可运行 `npx playwright install chromium`，也可以用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定现有 Chromium 可执行文件。测试自行启动临时端口，不需要先启动演示服务。

- 固定往返用例在 JSON 和 SQLite fixture 各跑一次。API 测试通过本机 IPC 发送 HTTP，浏览器测试通过 TCP 访问完整的 React → Node → 数据源链路。
- SQLite demo 用于日期比价、Explore、酒店和短租。所有价格为课堂报价；无库存显示为空。收据、真实供应商、付款和账户不在本地演示范围。
- 故障测试暂时移走临时数据库副本，交付数据库始终只读。浏览器断言使用角色、名称及少数稳定 test ID。
- 未配置天地图密钥时使用内置示意地图。折叠面板、页签、地图显示和供应商提示属于界面状态。

验收结果与证据见 [联调记录](docs/changes/2026-12-05-local-integration.md)。共享规则见 [契约](docs/contracts/README.md)。原始输入版本见 [联调基线](INTEGRATION-BASELINE.md)。

## 演示数据

网站和后端默认读取同一份整合数据库。[交付清单](data/integration/current/manifest.json)记录 SQLite 文件的 SHA-256、解压后的大小和压缩分片顺序。第一次运行 `npm start` 会自动解压到本地缓存并校验完整性，之后启动复用这份数据。切换演示环境前，清除以前设置的 `TRAVEL_DB` 路径即可使用仓库内的版本。

往返航班可以从上海浦东选香港、东京成田或曼谷。用 2027 年 1 月 7 日出发、1 月 14 日返回、1 位成人经济舱，可以展示推荐及其他去程、选择返程和预订报价。日期、旅客、舱等、航司以及中转筛选会影响选择数量。

更新演示库时，在可写的数据库副本上改数据，再用 `node scripts/generate-demo-db.mjs <更新后的.sqlite> <新的输出目录>` 生成新清单和压缩数据。将校验通过的整套输出替换 `data/integration/current`。媒体、SQL 和契约样例按用途单独维护。
