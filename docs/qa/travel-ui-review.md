# Google Travel 前端对照记录

## 2026-12-05 · 桌面复查

范围按 PRD v4 的 P1–P7 及项目路径记录列出。每行的状态针对具体操作。旧轮次记录只作为找入口的依据。本轮保存的截图都在当前目录。

环境为 Chrome、英文界面、浅色主题。测量时原站和本地 CSS 视口宽度均为 1494，DPR 均为 1.5。All filters 的原站可视高度为 709，本地为 765，原站出发地为 Chicago，本地样本为上海。数据和高度不同，因此截图用于对照控件的布局和打开方式，不能用于总体像素相似度判断。没有为所有页面重做同搜索条件的测量。

| PRD 页面或状态 | 入口 → 动作 → 结果 → 关闭或返回 | 本轮执行与边界 |
| --- | --- | --- |
| P5 Explore 一级页 · All filters | All filters → 打开 → 左栏筛选下方浮层；正文滚动，标题及底栏固定 → Esc、点地图或关闭图标 | 原站和本地实点。选择 Nonstop 即更新结果；本地 8 → 7；Esc 和点地图保留条件；清除恢复 8。 |
| P5 Explore · Stops、Price、Airlines、Duration、Bags | 快捷按钮 → 对应筛选 → 条件即时更新 → 同一入口、外部或 Esc 关闭 | 原站五项在此前已逐个打开。本轮 All filters 实点直飞和手提行李。本地手提行李由模拟报价决定；原站航空联盟分组与完整组合未验。 |
| P5 Explore · 舱位、行程类型、旅客、出发地、目的地、日期 | 查询栏 → 选项或录入 → 列表刷新 → 再打开或返回 | 舱位、目的地及日期为独立控件。原站与本地舱位在上轮实点。本轮未复测旅客、行程类型、出发地；这三项本地仍为样本固定条件。 |
| P5 Explore · 地图 | 出发点与价格点 → 点城市或变更视野 → 同页详情或结果更新 → 恢复地图或点返回 | 地图尺寸、缩放、复位上轮实点；本轮未再次完整测量。 |
| P5 Explore 二级 · 目的地 | 城市卡片 → 点 Dallas 或香港 → 替换左栏并保留地图 → 左栏返回 | 原站实点返回保留 Nonstop；本地实点后打开 View flights，原标签仍在原详情。价格解释、住宿类型、何时去的所有状态未在本轮逐个对照。 |
| P5 → P2 航班交接 | 目的地 → View flights → 新标签载入匹配航线 → 回原标签 | 原站与本地均确实打开新标签；验证本地仍带香港航线及停止条件。 |
| P5 → P6/P7 住宿交接 | Stays → View hotels 或 View rentals → 新标签查询 → 回原标签 | 本地实点两条，均新开标签；原站开法来自既有项目走查，未在本轮重做全部住宿类型。 |
| P1 Flights 一级页 | Flights → 搜索 → 结果 → Edit search | 本地点击搜索形成日期工具的改前基线；航线输入、人数、舱位组合未完整实测。 |
| P2 Flights 结果 | 搜索或 Explore → 列表 → 编辑或选去程 → 对应入口 | 本轮从两种入口进入本地列表，确认从 Explore 传入条件。所有结果筛选和排序未重测。 |
| P3 航段、返程、行程、供应商 | 展开航段 → 选择去程 → 选择返程 → 行程和预订选项 → 关闭或改选 | 上轮已在本地逐点，包括供应商模拟弹窗。本轮未把原站每个状态重新走一遍。 |
| P4 Date grid / Price graph | 结果页 → 日期网格或价格图 → 同一 Price insights 对话框切换 → Cancel/Esc 或 OK | 两站实点标签切换。本地取消保持 Jan 7–14，确认延长一天写回 Jan 7–15，Esc 关闭。价格基于现有模拟报价。当前 Dates 仍为七个出发日选项，原站去返日期矩阵未实现。 |
| P4 改期日历 | Change dates → 日历 → 选日期 → 应用或返回 | 上轮本地验证商务舱报价出现；本轮未重测跨月、不同舱位、所有回退分支。 |
| P6 Hotels 一级页及详情 | 酒店列表 → View prices → 详情，五个标签逐个切换 → Visit site 打开模拟供应商弹窗 → Esc 和返回列表 | 本轮本地酒店样本实点五个标签、弹窗和返回。原站全标签、筛选、各提供商和窄屏未重测。 |
| P7 Vacation Rentals 一级页及详情 | 短租列表 → View details → 详情，五个标签逐个切换 → Visit site 打开模拟供应商弹窗 → Esc 和返回列表 | 本轮本地短租样本实点五个标签、弹窗和返回。分享上轮本地实点；附近地点、各筛选组合及原站全部标签未重测。 |
| 全局菜单、Settings、币种 | 菜单或当前币种 → 路由或弹出控件 → 返回或关闭 | 本轮未重新验证。航班关注、特价等相邻原站页面是否属于交付范围待对照 PRD 原文。 |

## 截图与组件测量

| 模块 | 原站 | 改前 | 改后 |
| --- | --- | --- | --- |
| Explore All filters 打开 | [原站](explore-filters-reference.jpg) | [改前](explore-filters-before.jpg) | [改后](explore-filters-after.jpg) |
| Flights Date grid 打开 | [原站](flight-date-grid-reference.jpg) | [改前](flight-date-grid-before.jpg) | [改后](flight-date-grid-after.jpg) |

原站 All filters 白色面板 x=18、y=300、360×409 CSS px，8 px 圆角。内部滚动区 307 px 高，内容 1056 px。本地改前为全屏对话框遮罩。改后面板 x=16、y=274、365×485 CSS px，10 px 圆角，内部滚动区约 392 px 高，内容 734 px。两边均确认有独立滚动区。面板位置、内容密度、阴影与选项数量仍有视觉差异。原站详情资料及真实航班价格不能与本地模拟报价作视觉等同判断。

已测默认、展开、初始焦点、选中以及退出。全组件的独立悬浮、焦点环、窄屏和逐帧动画，以及其他页面逐组件的计算样式未完成。此记录不构成视觉验收通过。

## 二级和三级页面复查 · 功能与视觉分别记录

| 入口与状态 | 功能检查 | 视觉检查 |
| --- | --- | --- |
| Flights → Date grid → 选去返组合 → OK | 桌面实测 7×7 组合，选 1 月 7 日出发、15 日返回，矩阵和结果均为 US$324。支持当天往返，返程早于出发禁选。两轴可各自翻周。取消和 Esc 已实点。 | 与已有原站截图对照，增加报价二维表、当前行列、选中单元格和最低价提示。改后 Chrome 计算面板宽 940 px、高约 636 px、圆角 16 px，单元格高 43 px，点选时鼠标处于该单元格。原站返程轴在右，本地在左，面板密度和高亮配色也有差异。窄屏滚动未验。 |
| 选择去程 → 选择返程 → 行程确认 | 两段详情分别可展开。实测供应商弹窗、Esc、Change return 返回返程。保留选航段时的筛选。 | 行程确认重新划分航段与报价区域，截看了两段展开。未完成与原站逐组件对照。 |
| Hotels → 筛选 → 详情 Prices → 返回 | 酒店 4+ 筛选返回仍选中。退房日期 1 月 14 日改至 15 日，价格从 CN¥8,183 / 7 晚更新为 CN¥9,352 / 8 晚。返回列表保留退房日。 | 这轮调整了日期交互和筛选传递，未重做酒店详情外观。 |
| Vacation rentals → Lowest price → 详情 → 返回 | 本地同一首项 BORUI Plaza Residences，返回后仍按最低价排序。 | 这轮未重新对照短租详情的原站视觉。 |

[原站日期矩阵截图](flight-date-grid-reference.jpg) · [本地日期工具改前](flight-date-grid-after.jpg) · [本地日期矩阵改后](flight-date-matrix-after.jpg) · [本地行程确认](flight-itinerary-after.jpg)

## 逐路径 DOM 和组件测量复查

桌面 Chrome，1494×765 CSS px，DPR 1.5，英文浅色。原站 Chicago–Dallas、本地上海–香港。价格与底图不计作布局差异。两边内容与状态不能完全配对，因此保留对照图，没有做整页像素差图。

| 路径 | 功能 | 视觉 |
| --- | --- | --- |
| Explore → All filters → 滚到底 → 加一件手提行李 → Esc → 再打开 | **本样例通过**。原站滚动到底 693/693，本地改前 342/342，改后 609/609。两边再次打开均保留行李，增加按钮在达到上限后禁用。本地 Esc 后 Tab 到 Stops，Chrome 报告焦点样式激活。 | **仍有差异**。本地修正五个区块的标题、间距及固定标题/底栏比例。原站面板 x18/y300、360×465、8 px 圆角，内容高 1056 px。本地改前 x16/y274、365×485、10 px 圆角、内容高 734 px。改后 x16/y274、360×485、12 px 圆角、内容高 992 px。锚点、圆角和阴影尚有差异。独立悬浮对照未完成。 |
| Flights → 搜索结果 → 展开报价 → 选去程 → 选返程 → 行程确认 | **本样例通过**。原站报价和选中航段可展开，选择后各自进入下一步。先前本地点击收起仍显示报价，修复 CSS 对 hidden 的覆盖后，重测实际收起、键盘打开、供应商弹窗 Esc 和改返程都正常。去返程选择保留原查询参数。 | **仍有差异**。原站 Booking options 在所选航段下方，宽 1024 CSS px。本地由并排改为上下叠放，预订区宽 1060 px。展开报价前后本地卡片高约 198 / 223 px。原站航段控件的完整尺寸、行李和排放浮层仍未逐一对照。 |
| Hotels → View prices → 五个标签 → Visit site 或关闭 | **本样例通过**。原站五个栏目均实际点击并确认选中。改后本地五个栏目均选中，Price 按右箭头切到 Reviews，Visit site 打开模拟交接，Esc 关闭，详情 Close 返回列表。4+ 筛选返回保留。 | **仍有差异**。详情改成房源列表、内容、地图三栏；原站标签行 x288/y121、800×43.7。改后本地 x304/y157、797×40.7。价格面板内容仍不同，未按全部供应商状态对照。 |
| Vacation rentals → View details → 五个标签 → Visit site 或关闭 | **本样例通过**。原站实点了详细页，并确认各栏目选中。本地五个栏目与方向键功能通过，模拟交接可 Esc 关闭，详情 Close 返回短租列表。Lowest price 排序返回保留。 | **仍有差异**。本地同样改成三栏，标签行 x304/y190、797×40.7，原站 x288/y121、800×43.7。短租标题区仍比原站高。窄屏、所有浮层及所有地图控件未测。 |

| 对照截图 | 原站 | 本地改前 | 本地改后 |
| --- | --- | --- | --- |
| All filters | [原站](filters-scroll-reference.jpg) | [改前](filters-scroll-before.jpg) | [滚动到底](filters-scroll-after.jpg) |
| 展开报价 | [原站](expanded-offer-reference.jpg) | [改前](expanded-offer-before.jpg) | [改后](expanded-offer-after.jpg) |
| 行程确认 | [原站](itinerary-current-reference.jpg) | [改前](flight-itinerary-after.jpg) | [改后](itinerary-current-after.jpg) |
| 酒店 Prices | [原站](hotel-prices-current-reference.jpg) | [改前](hotel-prices-current-local.jpg) | [改后](hotel-prices-split-after.jpg) |
| 短租 Prices | [原站](rental-prices-current-reference.jpg) | [改前](rental-prices-current-local.jpg) | [改后](rental-prices-split-after.jpg) |

## 住宿价格详情复核

上一轮的 hotel-prices-split-after.jpg 截到了酒店列表，不能作为详情页视觉证据。以本次已确认详情路径、Prices 标签选中及 Booking options 可见后的两张截图为准。

- **功能**。酒店和短租各有两档模拟报价。实测从每晚切到总价，勾选灵活取消后只剩对应报价，点击报价进入模拟交接，Esc 可关闭。日期及原筛选返回路径继续沿用。未测试外部订房。
- **视觉**。两种房源的 Prices 都调整成紧凑标题、标签、日期行、独立价格控件和报价列表。取消这一状态下重复出现的 Your stay 卡片。桌面实测标签行 y116、宽 797 px，原站 y121、宽 800 px。页面地图、价格选项数量、照片和详细内容数据仍有明显差异。其他详情标签及航班三级页不能视为本轮视觉通过。
- [酒店 Prices](hotel-prices-detail-verified.jpg) · [短租 Prices](rental-prices-detail-verified.jpg)

## 二级及三级页面复测

| 路径 | 原站实测与本地改动 | 本地功能复测 | 视觉状态 |
| --- | --- | --- | --- |
| Explore → 目的地 → Stays | 原站住宿类型为单选组，具体房源可新开详情。本地使用同一批住宿模拟数据，类型切换同步更换卡片与链接。 | 点香港、切换两种住宿类型、打开具体房源。本地新标签保留目的地和日期。 | 部分对照。目的地详情 [原站](explore-detail-round-reference.jpg) 与 [本地](explore-detail-round-local.jpg)。不同城市，地图和价格不计入布局比较。 |
| Explore 报价 → 去程 → 返程 → 详情 | 原站点达拉斯报价新开去程结果，仍需确认。此前本地链接跳过该步。现改为在去程结果标记所点报价。 | 确认新标签、展开报价、选去程、选返程，最后出现行程确认和预订选项。 | 本轮只复测功能。报价和行程的视觉状态沿用上轮记录，未全量通过。 |
| 酒店或短租列表 → 详情 → 返回 | 本地详情侧栏复用原列表的筛选及排序，具体房源入口沿用结果面板。 | 4+ 后酒店侧栏维持三项，返回筛选仍选中。短租按最低价排序，详情侧栏首项与列表一致。 | 本轮未完成逐状态视觉验收。 |
| Explore 具体房源 → 独立详情 → Location／Photos | 原站独立页有 Location、About、Photos 和底部操作。此前本地沿用列表详情，且缺 Location。现在两个房源类型都有独立详情，保留从列表进入的面板模式。 | 酒店和短租各实点 Location、Photos、放大、Esc。焦点返回放大按钮。酒店底部 View prices 打开报价，短租 Visit website 打开模拟交接。返回列表保留城市、日期。 | 部分对照。[短租原站](rental-photos-round-reference.jpg) · [本地改前](rental-photos-round-local.jpg) · [本地改后](rental-photos-property-after.jpg) · [酒店改后](hotel-photos-property-after.jpg)。短租原站内容宽 1414.67 CSS px，本地改前 788.06 px，改后 1200 px。测量视口宽均为 1494 px，高度有差异。样本只有一张房源插图，原站照片分类、多图浏览及窄屏均未验收。 |
