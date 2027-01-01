# Moonlight Level Atlas · 关卡图鉴

**[打开在线图鉴](https://justin-sky.github.io/Moonlight-Level-Atlas/)**　·　[玩法总览](https://justin-sky.github.io/Moonlight-Level-Atlas/modes/index.html)　·　[主线心流](https://justin-sky.github.io/Moonlight-Level-Atlas/first/index.html)　·　[第 8 波小怪移动](https://justin-sky.github.io/Moonlight-Level-Atlas/levels/normal/1.html?wave=8&frame=1648#inspect)

离线查看关卡配置、出生布阵、地形和逐帧战斗记录。工程清单覆盖普通主线 230 关、困难主线 215 关，以及 26 类专项玩法的 4,169 个关卡与地图入口。

## 使用方法

直接点击上方的在线图鉴即可使用。也可以把整个仓库下载并解压，用新版 Chrome 或 Edge 打开根目录的 `index.html`。离线版直接读取本地文件，无需联网或启动服务器。

| 入口 | 适合查看 |
| --- | --- |
| [关卡目录](https://justin-sky.github.io/Moonlight-Level-Atlas/) | 按玩法、编号、地图或怪物名称搜索，选择两关对比 |
| [玩法分析](https://justin-sky.github.io/Moonlight-Level-Atlas/modes/index.html) | 28 个分类的推进规则、曲线、出场分布和高峰片段 |
| [主线心流](https://justin-sky.github.io/Moonlight-Level-Atlas/first/index.html) | 普通主线 230 章动态回放、压力图与心流曲线，含首章逐波解读和候选布阵试演 |
| [第一关第 8 波](https://justin-sky.github.io/Moonlight-Level-Atlas/levels/normal/1.html?wave=8&frame=1648#inspect) | 出场预警与小怪追击 |
| [第三关首间](https://justin-sky.github.io/Moonlight-Level-Atlas/levels/normal/3.html?wave=1#inspect) | 石块、水域、阻挡和场景摆件图层 |
| [第三关布阵对照](https://justin-sky.github.io/Moonlight-Level-Atlas/formations/normal-3.html?wave=1#compare) | 并排切换两组布阵，按同一段方向输入观察路线差异 |
| [第四关第 17 段](https://justin-sky.github.io/Moonlight-Level-Atlas/levels/normal/4.html?wave=17&frame=3964#inspect) | 计时增援、上一批留存与同屏峰值 |
| [关卡目录 CSV](关卡目录.csv) · [玩法统计 CSV](玩法统计.csv) | 离线筛选与交叉核对 |

关卡页默认停在便于观察的时刻。点击播放、切换速度、拖动时间轴，或勾选全关连播。点击场上的敌人可以追踪路线、生命和动作。出生布阵模式固定显示出场位置。地图可独立显示障碍、摆件、玩家路线、飞行范围及双方弹道。

## 记录范围

* 每个战斗入口对应一份本地验收演算。普通与困难主线读取既有输入，其他玩法使用工程内的操作规划程序重放。地图和配置取自本地工程。角色位置按每秒 30 个逻辑帧记录，横轴为 X，纵轴为 Z。
* 共计 4,614 个入口、136,379 个配置段、49,970,148 个逻辑帧和 1,456,131 次击杀。其中 126,325 段有可播放的战斗，其他段包含不消耗战斗帧的选择、跳过和未到达事件。未进入的战斗只显示可读取的配置。
* 清单记录 3,993 次通过、621 次未通过。未通过中有一场足球比赛加时后平局，页面按运动项目的实际结果单列。试验结果依赖角色属性、输入和种子，不能当作玩家胜率。
* 支持同编号不同地图的独立对战入口。部分玩法共用战斗表。协作与对战范围限于本地训练逻辑，不含线上匹配、排名和服务端结算。
* 位置保留两位小数，图标大小便于辨识。弹道记录每帧结算后仍在场的飞行物。瞬时命中、近战与范围伤害可能没有单独弹道。

## 识别回放与候选布阵

在关卡页点击「播放」可以看到本局实际走过的路线。遇到原地不动的敌人，先查看出场时间，再在追踪菜单里查看它的总移动距离。第 1 关第 8 波建议从 00:54.93 附近观察。切到「出生布阵」会暂停回放，方便检查站位。

506 个入口另有「布阵对照」，覆盖 12,248 个多选段落、382,406 个候选组合。373,806 个组合可独立试演，每次从该段开始，沿用该段的方向输入，不继承前段的血量和技能。8,600 个组合缺少可用的战斗输入，只显示配置。独立试演的结果与整关记录可能不同。

普通与困难第 143 关各有 4 个段落引用了找不到的阵容名。页面同时标出配置名和本地战斗模块回退后实际使用的布阵。更多细节见 [验证记录](CHECKS.md)。

## 项目结构

`assets/` 存放界面、地图绘制、解码与统计逻辑。`levels/` 存放逐关数据页，`modes/` 存放玩法分析页，`first/` 存放主线心流，`formations/` 存放独立布阵对照。浏览只需要这些目录和根目录的 HTML、CSV 文件。

2,358 个页面读取 `assets/shared/` 下的 22 份共享回放数据。192 个布阵对照页也共享了 22 组完全相同的试演数据，存放在 `assets/formations/`。每个页面保留自己的玩法、编号与地图信息。复制或解压时请保留目录结构。

[`build/`](build/README.md) 包含分析工具、打包方法和检查步骤。重新提取记录需要配套的 UnityVisual 与 UnityPort 工程、对应战斗运行库及操作记录。仓库不分发这些工程、运行库、临时数据或本机凭据。
