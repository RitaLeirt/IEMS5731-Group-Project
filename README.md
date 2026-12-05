# IEMS5731 本地联调版

## Explore V5 数据库

V5 的还原方法、Node 启动命令与验收证据见 [V5 数据库使用说明](data/integration/v5/README.md)。

在此独立目录运行 React 源码。Node 在同一端口处理 `/api/v1`，默认只读打开随项目提供的 SQLite V3，选择 `demo` 数据集。启动需要 Node 22.13 或更新版本；本机实测 Node 24.13 和桌面 Chrome。

```powershell
npm.cmd start
```

打开 http://127.0.0.1:5173 。要重跑 US$360 的固定验收样例，停止服务，然后使用同一个入口指定数据集。

```powershell
npm.cmd start -- --profile=fixture
```

`npm.cmd start -- --source=json --profile=fixture` 可单独复现接入 SQLite 之前的 HTTP 链路。`--port=5174` 可选择其他本地端口。替换只读数据库路径使用环境变量 `TRAVEL_DB`。服务会输出实际数据源、数据集和端口。读取失败返回契约错误，前端可重试。

## 回归

```powershell
npm.cmd test
```

在新工作副本先运行 `npm install`。浏览器测试优先使用 Playwright 安装的 Chromium，其次使用本机 Chrome。两者均未安装时可运行 `npx playwright install chromium`，也可以用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定现有 Chromium 可执行文件。测试自行启动临时端口，不需要先启动演示服务。

- 固定往返用例在 JSON 和 SQLite fixture 各跑一次。API 测试通过本机 IPC 发送 HTTP，浏览器测试通过 TCP 访问完整的 React → Node → 数据源链路。
- SQLite demo 用于日期比价、Explore、酒店和短租。所有价格为课堂报价；无库存显示为空。收据、真实供应商、付款和账户不在本地演示范围。
- 故障测试暂时移走临时数据库副本，交付数据库始终只读。浏览器断言使用角色、名称及少数稳定 test ID。
- 未配置天地图密钥时使用内置示意地图。折叠面板、页签、地图显示和供应商提示属于界面状态。

## Explore V5.1 数据

[Explore 第 3–7 项数据增量](data/integration/explore-supplement/README.md)包含还原命令、天气资料、演示数据脚本和数据库验收。使用已有 V5 数据库生成独立副本，再通过 `TRAVEL_DB` 接入。

## Explore V6 素材

[V6 航司图标与酒店示意照片](data/integration/v6/README.md)包含素材目录和 V5.1 至 V6 的数据库重建命令。

验收结果与证据见 [联调记录](docs/changes/2026-12-05-local-integration.md)。共享规则见 [契约](docs/contracts/README.md)。原始输入版本见 [联调基线](INTEGRATION-BASELINE.md)。
