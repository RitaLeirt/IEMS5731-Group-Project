# Explore V6 航司图标与酒店示意照片

以 V5.1 提交 `7910935` 和数据契约 `ae9d4bf` 为基线。V6 数据库包含 V5.1 的目的地问答、住宿数量、气象与热度、固定行程价格历史和费率跳转，再增加素材与映射。

## 航司图标

[名称、代码、位置与来源清单](airline-catalog.csv)按四张截图的顺序记录 177 个图格。176 张 PNG 保留原始 112×112 图格像素。第 59 格 Air Tahiti Nui 的截图为空白，交付图标来自航司官方图库。第 10 与第 45 格分别来自 BA 的两个域名，对应同一家 British Airways。两张裁图均有独立文件，运行时 BA 使用第 10 格。

名称按原始品牌目录核对。代码与 Travelpayouts 的公开参考数据逐项比对，历史条目用 OpenFlights 和对应运营方资料复核；LEVEL、Riyadh Air、Corendon Dutch Airlines 另有独立来源。AirAsia 图格保留截图中的 MOVE 品牌，代码关联 AK。历史、曾归其他航司或留作品牌记录的六条代码保留在目录，170 条主映射供报价使用。V5.1 航班中的东航 MU 缺少对应图格，Explore 用名称展示，`logoUrl` 为 null。

- [Logo.dev 航司目录](https://www.logo.dev/search/categories/airlines) · [Air Tahiti Nui 官方图库](https://www.airtahitinui.com/en/photos-videos)
- [IATA 航司代码查询](https://www.iata.org/en/publications/directories/code-search/) · [Travelpayouts 参考 API](https://api.travelpayouts.com/data/en/airlines.json) · [OpenFlights](https://openflights.org/data?lang=en_US)

SQLite 的 `airline_logo_catalog` 保存原始位置和可追溯名称；`carrier_logos` 每个可查询代码关联一个站内资源路径。Explore 使用每条匹配报价去程首段的营销代码。

## 酒店实拍示意图

项目只新增两张上传的 JPEG 文件。以 `stay_id` 的散列固定选图，酒店搜索封面、Explore 住宿预览及同一房源详情首图共用选择结果。`hotel_photo_assets` 保存两条资源，`explore_stay_photos` 保存每家酒店的引用。展示标有 Demo photo。素材的原始作者及许可未随附件提供，`sourceUrl` 与 `licenseUrl` 指向站内说明。民宿继续使用自己的存量素材。

## 在项目中使用

分支已包含图标、照片和 [V6 SQLite 压缩快照](travel-demo-v6.sqlite.xz)。首次运行安装仓库依赖。在仓库根目录解压快照并启动 Web 服务。

```sh
xz -dk data/integration/v6/travel-demo-v6.sqlite.xz
TRAVEL_DB=data/integration/v6/travel-demo-v6.sqlite npm start
```

解压后 SQLite 的 SHA-256 为 `aaf67d80518774a037489afe53d89f1db6d542df90da3a1bcff4126283c5ab98`。

从 V5.1 数据库离线重建 V6 和运行验收的命令如下。

```sh
python3 data/integration/v6/seed.py /absolute/path/to/v5.1.sqlite data/integration/v6/travel-demo-v6.sqlite
node data/integration/v6/verify.mjs data/integration/v6/travel-demo-v6.sqlite
```

已有裁图随分支提交。要从原图复核裁切，可在 macOS 用 `extract-airline-logos.py` 指定素材输出文件夹及按顺序排列的四张 PNG。Air Tahiti Nui 的第 59 格补图由官方图库提供，保留在素材目录。

[验收记录](../../../docs/changes/archive/2026-12-05-explore-v6-media.md)
