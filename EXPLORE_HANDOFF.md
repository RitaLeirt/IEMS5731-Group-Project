# Explore 前端交接

页面统一调用 searchExplore(query, signal)。演示实现读取现有 travelService 的目的地数据。接入 HTTP 时在此处映射 PRD 的 lowestPrice、dateRange 和 coordinates，并从详情接口取得航班和住宿。不应在 API 失败时回退到假数据。页面已处理加载、空结果、失败和重试。

当前查询支持城市或国家、USD 价格上限和直飞。出发地、往返、舱位显示为固定数据集条件。新增可操作控件时同步扩展查询参数、fixture 和验收样例。地图与列表共享同一组记录，目的地 id 是选中键。

验收：筛选 USD 400 + Nonstop，检查列表和气泡；从气泡打开香港，返回后保留筛选。输入不存在的城市，清除条件后恢复结果。HTTP 接入后另测错误和重试。默认区域图使用 Natural Earth 1:110m land 公共领域数据，仅绘制海岸线。
