# 固定日期往返联调契约

**本地联调更新（2026-12-05）**　独立 integration/local 已在 JSON 和 SQLite fixture 上完成 S01–S12 与浏览器往返验收。原文的未联调结论属于输入版本。复验命令与覆盖边界见[本地联调记录](2026-12-05-local-integration.md)。

**当前状态**　V1 的地点联想、固定日期往返搜索和报价详情均已实现。用户在普通 PowerShell 复测统一入口，20 项全通过，其中 19 项通过本机 TCP HTTP 验证，包括 S01–S12，另 1 项直接验证多人报价规则。数据库联调和浏览器端到端待验证。

## 问题与目标

前端并行开发时，让前端、后端、数据库使用同一组固定日期往返输入、输出和种子。

**范围**　固定日期往返的共享规则与联调用例。实际判定以[接口契约](../contracts/03-api-contract.md)及[共同用例](../contracts/04-integration-cases.md)为准。

## 固定日期往返的旅客与报价规则

- 人数按 `adults`、`children`、`infantsInSeat`、`infantsOnLap` 四项分别比较，并同时匹配舱等。四项须为非负整数，至少一位成人，膝上婴儿数至多为成人数，总人数至多 9。不合法的请求返回 `400 INVALID_QUERY`。
- `totalPrice` 是当前旅客组合的完整往返含模拟税费总价。搜索直接使用匹配组合的种子总价，换算后再做价格筛选、排序及最低价计算。当前种子只覆盖 1 成人经济舱。比如 1 成人的 $316 是该组合的往返全价，2 成人需要单独种入该组合的全价。
- 合法的多人请求若无精确匹配的报价，去程搜索返回 `200`、空 `items`、`total=0` 和 `minPrice=null`。已选去程在当前旅客组合下无兼容报价时，返程搜索返回 `409 SELECTION_STALE`，错误字段为 `selectedOutboundId`。

## 本地启动与测试

从项目根目录运行 `node backend/server.mjs`，默认监听 `http://127.0.0.1:8080/api/v1`。报价详情使用完整报价 ID，省略 `currency` 时返回 USD，先验币种再查报价。

在普通 PowerShell 的项目根目录运行下面一条命令复测 TCP。测试自动启动同一个后端、使用临时端口，结束后自动关闭服务。

```powershell
Remove-Item Env:IEMS5731_TEST_IPC -ErrorAction SilentlyContinue; node --test backend/flight-search.test.mjs
```

12 月 5 日，受限环境的 TCP 连接曾返回 `EACCES`，改用本地命名管道验证时 20 项通过。随后用户在普通 PowerShell 复跑 TCP 测试，输出 `tests 20`、`pass 20`、`fail 0`、`skipped 0`，耗时 `395.4272 ms`。

## 验收

| 入口与初始状态 | 操作与预期 | 实际结果及证据 | 结论 |
| --- | --- | --- | --- |
| 本地项目根目录，共同样例已存在 | 运行 `node docs/contracts/check-flight-roundtrip.mjs`，脚本验证样例并成功退出 | 12 月 5 日本地运行，输出 `Fixture verified: 12 case definitions; HTTP not run.`。[校验脚本](../contracts/check-flight-roundtrip.mjs) | 通过 |
| 本地后端读取共享种子的 `seed.places` | 发出 S01 的 `GET /api/v1/places?q=PVG`，返回 200 且第一项与 PVG 种子记录一致 | 12 月 5 日，用户在普通 PowerShell 中启动后端并从独立进程请求 `http://127.0.0.1:8080/api/v1/places?q=PVG`。实际输出 `PASS S01 \| HTTP 200 \| PVG \| Full fixture match`。 | 通过 |
| 固定日期往返搜索已读取共享种子 | 用 S02、S03、S06、S07、S08、S10、S11 检查去返程、空结果、错误及分页 | 12 月 5 日，用户在普通 PowerShell 复测，7 项通过本机 TCP HTTP 验证。 | 通过 |
| 报价详情已读取共享种子 | 用 S04、S05、S09、S12 检查完整报价、换汇和错误响应 | 12 月 5 日，4 项通过本机 TCP HTTP 验证。S04 返回 `200` 和 `36000 USD` 小单位。S05 返回 `200` 和 `259200 CNY` 小单位。S09 返回 `404 NOT_FOUND`，`field=null`。S12 返回 `400 INVALID_QUERY`，`field=currency`。 | 通过 |
| 当前种子只覆盖 1 成人经济舱 | 用 2 成人或 1 成人加 1 儿童搜索并确认空结果。携带旧去程进入返程则报 409，人数不合法报 400。 | 同轮测试通过上述 HTTP 断言。另用独立测试种子验证已录入的 2 成人报价直接使用该组合总价。 | 通过 |
| HTTP 与数据库均使用同一组种子 | 逐条运行 S01–S12，按用例断言 HTTP 响应及数据库数据 | 统一入口已通过 S01–S12 的本机 TCP HTTP 断言。数据库联调待验证。[共同用例](../contracts/04-integration-cases.md) | 部分验证 |
| 浏览器已接入完整报价，并加载同一组种子 | 选第二个返程显示 $360，刷新保留该组合，改日期清除旧选择 | 本地旧流程只走过模拟报价和 URL 选中状态，尚未验证这组合同金额。[历史实测](../qa/2026-12-05-contract-flow-evidence.md) | 未测 |

## 实际改动

在契约中定义详情币种、去返程阶段校验、稳定报价 ID 和完整往返总价。同期补齐住宿最低价规则，该规则另行验收。

12 月 5 日，后端增加 `POST /api/v1/flights/search`，按共享种子的旅客组合、舱等和完整往返报价执行搜索。新增的搜索测试共通过 13 项，其中 12 项走 HTTP，1 项验证独立多人种子的报价处理。

12 月 5 日，后端增加 `GET /api/v1/flights/offers/{id}`，与搜索共用币种校验和报价换算。`backend/flight-fixture.mjs` 负责读取共享种子和用例，业务规则接收种子参数。现有测试入口扩展到 S01–S12，并覆盖默认币种和错误优先级。

## 遗留项

- 数据库接入后重跑 S01–S12。页面接入后，用同一组种子补测总价、刷新和改日期。

## 联调补充（2026-12-05）
同一已选行程只换显示币种时复核组合及报价。验收：第二返程切 CNY 后读取同一 ID 的 CNY 详情并显示 CN¥2,592；失效、空结果或服务失败不得保留 USD 旧价。权威规则见 [恢复与回退](../contracts/03-api-contract.md)。
