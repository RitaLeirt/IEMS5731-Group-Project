# 合并演示数据入口

状态为已完成。工作区只剩 `data/integration/travel-demo-simulated.sqlite` 一份 SQLite。

目标是将本地默认启动和集成验收统一到亚洲演示 SQLite，移除工作区旧版 V3 数据副本。已提交的 V3 快照仍可用于复现实验。保留现行契约、演示库和仍执行的 JSON 航班测试样例。

| 验收 | 可观察结果 |
| --- | --- |
| 默认 Node 启动 | 未设置 TRAVEL_DB 直接读取亚洲版。东京和万象的航班与住宿有价。 |
| 旧数据移除 | 工作区仅一个 SQLite，旧 V3 二进制和逐表导出在 Git 版本记录可取回。 |
| 现有回归 | SQLite demo 和 fixture 均可使用同一数据库文件，独立测试通过副本操作。 |
| 完整重建 | 生成器从 V3 版本记录或显式历史输入构建新的副本。 |

## 实际验收

- 默认 SQLite demo 启动读取亚洲数据库，未设置 `TRAVEL_DB`。万象默认航班 US$227，酒店与短租各 3 间。
- 清理旧 SQLite、22 份导出 CSV 和一份重复 JSON 测试样例，共 24 个旧文件。V3 原版可从 Git 提交 `c0041fcf3651f098bd9cf44f9bfd876e168b3a7f` 恢复。当前唯一 SQLite 内容的 SHA-256 为 `AE193B45FCA02FF7FE7A8971456C4A77468E5C9C4DEF2B1E2DC1E9E348411467`。
- 清理后，Chrome 与 Node 集成回归 28/28，JSON 和 SQLite 航班 HTTP 回归各 20/20。生成器从固定 V3 Git 快照成功重建，输出的 SHA-256 与当前文件相同。
