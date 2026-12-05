# Explore 全球底图与缩放

状态 · 本地地图验收通过。基线为 V6 的 `38a6a5b`。

当前无天地图密钥时，Explore 使用一张亚洲区域 SVG。新底图参考原站地图的水域、地表、地形和边界层次，以课程站自有样式绘制全球。范围为 Explore 底图与缩放，沿用现有航班数据。

| 验收 | 预期 |
| --- | --- |
| M01 | 用无密钥的公开地图 API 读取矢量和地形瓦片，显示青蓝水域、暖色陆地、植被、山地、边界、地名与可读署名。 |
| M02 | 从亚洲默认视图连续缩小到完整世界，再放大、重置。放大时切换更细瓦片。 |
| M03 | 外部服务或 WebGL 不可用时，使用随项目提供的全球概览，缩放控件继续可用。 |
| M04 | React 和 TypeScript 构建成功，桌面和窄屏地图保持可操作。 |


## 地图样式与来源

2026-12-05 在 Chrome 打开 Google Explore 简体中文页面，观察亚洲视图与缩小后的世界视图。区域视图显示浅色陆地、绿色地表、青蓝水域、起伏山地、行政界线及分级标注。项目采用青蓝水域、暖色陆地、绿灰地表和独立的 MapLibre 样式。价格气泡按屏幕空间显示，拥挤的报价保留为可聚焦的小圆点。 [Google Explore](https://www.google.com/travel/explore?hl=zh-CN)

- Maptoolkit 提供免密钥的 OSM 矢量瓦片和区域 Natural Earth 彩色地表。比例较大时，Mapterhorn 高程绘制更细的阴影。页面保留服务提供方的图标、地图数据与高程署名。 [Maptoolkit 矢量瓦片](https://docs.maptoolkit.org/vector-tiles/) · [Maptoolkit 署名要求](https://docs.maptoolkit.org/attribution/) · [Mapterhorn 数据来源](https://mapterhorn.com/attribution/)
- 随项目提供的全球概览提取自 Natural Earth 1:110m 国家边界 v5.1.2，坐标保留三位小数。概览在在线矢量加载前显示，也可用于离线演示。 [Natural Earth 源数据](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_countries.geojson) · [Natural Earth 使用条款](https://www.naturalearthdata.com/about/terms-of-use/)

## 实测

| 验收 | Chrome 观察 |
| --- | --- |
| M01 | 通过。V6 数据下连接真实瓦片，核对 MVT、Natural Earth 地表与 Mapterhorn 高程响应及署名。 |
| M02 | 通过。1480 × 850 桌面从亚洲缩到完整世界，减号在世界尺度禁用。重置返回亚洲，再放大读取高程瓦片。 |
| M03 | 通过。阻断供应方请求后，备用地图仍显示全球地理范围，并能缩小和重置。 |
| M04 | 通过。390 × 844 窄屏打开地图并放大、重置。TypeScript 和 Vite 构建通过。 |

实测命令

```sh
npm run build
VITE_EXPLORE_BASEMAP=overview npm test
TRAVEL_TEST_LIVE_MAP=1 node --test --test-timeout=80000 tests/explore-global-map.test.mjs
```

离线回归通过 40 项 fixture HTTP、26 项既有集成和 1 项新增地图测试。在线地图测试另行实跑，通过 2 项。

MapLibre 作为独立异步块加载。Vite 对该块的体积给出提示，实测构建成功。

## 同日修正 · 价格卡和地图线条

价格卡在浏览和选中详情各显示两行，城市名在上，现有金额和币种在下。已有匹配报价的地图位置使用飞机标记。业务接口沿用 `POST /api/v1/explore/search` 的 `ExploreQuery` → `Page<ExploreCard>`，SQLite 快照和后端契约无变更。

在线底图从现有 `admin` 瓦片绘制国界实线、行政区虚线和争议边界虚线，从 `water` 瓦片绘制河流。缩放后显示更细的行政区和水道。离线时显示随项目分发的全球概览。 [Maptoolkit 瓦片字段](https://docs.maptoolkit.org/vector-tiles/schema-reference/)

以 V6 SQLite 执行上述在线地图测试，两项均通过。浏览器点击台北报价，确认浏览与选中后均为两行，飞机图标正常渲染。亚洲视图可见国界实线和河流，近景可见行政区虚线。离线运行 `npm test`，40 项 HTTP 测试与 27 项集成测试通过，验证人民币报价仍与列表一致。TypeScript 和 Vite 构建通过。
