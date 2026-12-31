<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#102d37">
<title>月光森林 · 第一关逐波拆解</title>
<style>@@CSS@@</style>
</head>
<body>
<header id="top">
  <div class="wrap mast">
    <a class="brand" href="../index.html" title="返回全部玩法"><svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4Q28 4 28 25L8 24Z M4 28 27 5M20 6l7-1-1 7M3 23l1 5 5 1"/><path d="M9 4 4 4m24 19v5"/></svg>关卡拆解</a>
    <nav><a href="../index.html">全部玩法</a><a href="#waves">波次推演</a><a href="#chapters">分段设计</a><a href="#ledger">逐波记录</a></nav>
    <button class="download" data-csv="0"><svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 12v5h14v-5"/></svg>导出<span>逐波</span> CSV</button>
  </div>
</header>
<main class="wrap">
  <div class="intro">
    <div>
      <div class="tag">普通主线　/　CHAPTER 01</div>
      <h1>月光森林</h1>
      <p>从两排弓手到双形态首领，五段战斗逐步收紧走位空间。</p>
    </div>
    <dl class="overview">
      <div><dt>总波次</dt><dd>50</dd></div>
      <div><dt>预设敌人</dt><dd>226</dd></div>
      <div><dt>含分裂与变身</dt><dd>283</dd></div>
      <div><dt>演示用时</dt><dd>06:15<small>.93</small></dd></div>
    </dl>
  </div>
  <noscript>请启用 JavaScript 查看交互布阵与演示记录。</noscript>
  <section id="waves" class="panel">
    <div class="row sectiontop">
      <h2>全关节奏</h2>
      <div class="segment" id="metrics" role="group" aria-label="图表指标"><button data-m="count" aria-pressed="true">目标数</button><button data-m="hp" aria-pressed="false">总生命</button><button data-m="time" aria-pressed="false">演示用时</button></div>
    </div>
    <div class="plotbox">
      <div id="plot" aria-label="全关五十波数据，选择一波查看详情"></div>
      <div id="tip" role="tooltip" hidden></div>
      <div class="row legendrow"><div id="legend" class="keys"></div><span class="muted" id="plotNote"></span></div>
    </div>
    <div class="row controls">
      <div class="group pager">
        <button id="prev" aria-label="上一波" title="上一波（←）">‹</button>
        <select id="wave" aria-label="选择波次"></select>
        <button id="next" aria-label="下一波" title="下一波（→）">›</button>
      </div>
      <div class="group jumps"><span class="muted">看点</span><button data-go="1">01 开场</button><button data-go="4">04 分裂</button><button data-go="8">08 追击</button><button data-go="10">10 首领</button><button data-go="36">36 合围</button><button data-go="46">46 三批</button><button data-go="50">50 终战</button></div>
    </div>
    <div class="inspect">
      <div class="dark">
        <div class="row maphead">
          <div id="mapmode" role="group" aria-label="地图模式">
            <button id="dynamic" aria-pressed="true">动态回放</button><button id="static" aria-pressed="false">出生布阵</button>
          </div>
          <h3 id="maplabel" hidden>出场位置</h3>
          <div class="group layers">
            <label class="pathcheck" id="terraincheck"><input type="checkbox" id="terrain" checked>地形</label>
            <label class="pathcheck" id="pathcheck"><input type="checkbox" id="trail" checked>玩家走位</label>
            <label class="pathcheck" id="firecheck"><input type="checkbox" id="fire" checked>敌方弹道</label>
          </div>
        </div>
        <div class="scene">
          <div id="board"></div>
          <div class="batches">
            <div id="live"></div>
            <div id="batches"></div>
            <div class="mapkey" id="mapkey"></div>
            <button id="restartWave" hidden>↺ 重播本波</button>
          </div>
        </div>
        <div class="terrainInfo" id="terrainInfo"></div>
        <div id="actorInfo" hidden>
          <div class="row focusline">
            <select id="focusUnit" aria-label="追踪单只怪物"></select>
            <button id="seeAction" title="从动作开始前播放">看移动</button>
            <button id="clearUnit" hidden aria-label="取消追踪">取消</button>
          </div>
          <div id="focusText"></div>
        </div>
        <div class="timewrap">
          <div class="row"><strong id="timer"></strong><span id="clock"></span></div>
          <div class="seek"><div id="ticks"></div><input type="range" min="0" max="100" step="1" id="scrub" aria-label="当前波次的时间"></div>
          <div class="row">
            <div class="group playtools">
              <button id="play">播放</button><button id="replay" aria-label="从头播放本波" title="从头播放本波">↺</button>
              <select id="rate" aria-label="播放倍速"><option value=".25">0.25×</option><option value=".5">0.5×</option><option selected value="1">1×</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option></select>
            </div>
            <label class="check" title="时间轴切换到全关，黄色刻度标出五场首领战"><input id="auto" type="checkbox">全关连播</label>
          </div>
        </div>
        <p class="darknote" id="darknote"></p>
      </div>
      <div class="reading">
        <div class="row"><span id="waveTag" class="tag"></span><span id="source" class="muted"></span></div>
        <h2 id="title" aria-live="polite"></h2>
        <p id="text"></p>
        <dl id="measure"></dl>
        <div id="composition"></div>
        <div id="motionNote" hidden></div>
        <div class="layoutctrl" id="layoutctrl"><label for="layout">查看布阵</label><select id="layout"></select><button id="default">恢复默认</button></div>
        <div id="detail"></div>
      </div>
    </div>
  </section>
  <section id="chapters">
    <div class="row sectiontitle"><h2>同一套节奏，五次加压</h2><span class="muted">每段 4 波战斗 → 宝箱 → 3 波战斗 → 天使 → 首领</span></div>
    <div id="phases"></div>
    <div class="panel compare">
      <div class="row"><h2>两波对照</h2><div class="group presets"><button data-pair="1,4">同样四只</button><button data-pair="10,50">首尾首领</button><button data-pair="36,46">两次围攻</button></div></div>
      <div class="versus"><select id="a" aria-label="对照左侧波次"></select><span>与</span><select id="b" aria-label="对照右侧波次"></select></div>
      <div id="compareRows"></div>
      <p id="comparison" aria-live="polite"></p>
    </div>
  </section>
  <section class="panel" id="ledger">
    <div class="row sectiontop">
      <h2>逐波记录 <small id="total"></small></h2>
      <div class="group filters">
        <input type="search" id="search" placeholder="搜怪物名、波次或布阵" aria-label="搜索怪物、波次或布阵">
        <select aria-label="筛选类型" id="type"><option value="0">全部类型</option><option value="1">小怪</option><option value="2">首领</option><option value="4">宝箱</option><option value="3">天使</option><option value="5">含分裂或变身</option><option value="6">预计升级</option></select>
        <select id="sort" aria-label="记录排序"><option value="n">按波次</option><option value="count">目标多的在前</option><option value="hp">总生命高的在前</option><option value="time">演示用时长的在前</option></select>
      </div>
    </div>
    <div class="row tablehint"><span>点波号回到地图。目标包含分裂与第二形态。</span><div class="group"><button class="textlink" data-csv="1">226 条出生坐标 CSV ↓</button><button class="textlink" data-csv="2">283 条移动记录 CSV ↓</button></div></div>
    <table><thead><tr><th>波次</th><th>布阵</th><th>预设敌人 / 事件</th><th>演示起点 / 用时</th><th>目标 / 总生命</th><th>设计解读</th></tr></thead><tbody id="rows"></tbody></table>
    <div id="empty" hidden>没有符合条件的记录。<button id="reset">清除筛选</button></div>
  </section>
  <details class="panel" id="notes"><summary>数据来源、计算方法与演示限制</summary>
    <div class="methods">
      <p><b>地图。</b>普通第 1 章，种子 1027。地图为 13 × 33 格，中央为原点，右方为 +X，上方为 +Z。预设点先预警 1 秒，分裂和变身预警 10 帧。「动态回放」按当前帧显示存活目标。「出生布阵」固定显示 226 个预设点的出场过程。</p>
      <p><b>地形。</b>全章共用 S_1_1。外墙按物理文件的 4 条地面边界绘制，X 边界为 ±6.5，Z 边界为 ±16.5。429 格全部可通行，水域、石块、静态障碍和地图摆件列表均为空。底纹按地格编号区分，深浅仅表示地面差异。角色有体积，中心会在接触边界之前停下。</p>
      <p><b>移动与攻击。</b>用工程内的 LocalBattle 战斗模块执行原始关卡、怪物 AI、技能选择与玩家输入，记录 283 个目标逐帧的坐标、状态和生命。48 个进度检查点的帧号、击杀、伤害等与日志吻合。轨迹来自离线演算，其他走位、技能和随机种子会改变战况。红点仅显示每帧结算后仍在场的敌方飞行物，不含玩家攻击、瞬时命中和范围效果。</p>
      <p><b>行动统计。</b>同一目标任意两帧的坐标不同即计入移动。路程以格为单位，按保留两位小数的连续位置累加，包含击杀帧。击杀帧起移除该目标，可能仍有新的分裂预警或残余弹道。移动记录的秒数相对本波起点，空白表示这局没有对应动作。</p>
      <p><b>演示。</b>读取 30 帧/秒的历史演示。40 个战斗波用相邻起始帧之差计时，含过场等待。选卡暂停不计时。演示用完技能池后跳过 39、45、49 波，这三个节点沿用下一波起点。历史演示选卡与正式闯关有区别，用时只代表这一局。<span id="heroNote"></span></p>
      <p><b>战斗负担。</b>总生命按每种怪物的基础生命乘波次倍率求和，递归计入分裂和变身。默认布阵与演示的逐波击杀、伤害增量均吻合。攻击倍率不等于实际承伤。预计升级按正式局基础掉落累计经验计算，假定全收集，无经验加成、额外敌人或提前封顶。普通过关后可分别挑战 570 秒内通关、受击不超过 5 次和不复活三项星级目标。</p>
      <p><b>切换布阵。</b>默认选项对应原演示。另有 1,360 组波次与布阵组合，均先将原始输入重放到该波，再替换本波布阵，继续用同一段操作独立演算。遇到清场、玩家阵亡或该波输入用完就停止。候选试演只影响本波，分裂数量为理论上限。总览、对照和导出保留默认数据。怪物缺少独立名称时按模型取描述名。走位建议与关卡意图为设计分析。</p>
      <h3>核对路径</h3>
      <ul><li><code>UnityPort/Reports/chapter1.tsv · S_1_1.tsv · route.tsv · second.tsv</code></li>
      <li><code>UnityVisual/Assets/Data/Maps/Waves/SeriesS/S_1_1.bytes</code> 与 <code>Data/Replays/ChapterInput.bytes · ReplayResults.txt</code></li>
      <li><code>Data/Maps/Layouts/SeriesS/S_1_1/MapDataS_1_1.asset</code> 中的 Bounding，以及 <code>Simulation/Maps/MissionData.cs</code> 中的碰撞区域和地格转换。</li>
      <li><code>Data/Tables</code> 下的 Chapter_MainChapter、Mission_SurvivalMission（1001001–1001050）、Character_entity、Weapon_Weapon、Exp_exp、Chapter_MissionReward。</li>
      <li><code>Assets/Scripts/Gameplay/Simulation</code> 下的 LocalChapter.cs、LocalBattle.cs、LocalBattleTasks.cs、LocalBattleDeaths.cs、LocalBattleProgress.cs 与 LocalBattleEncounters.cs。移动与攻击任务来自 <code>Gameplay/AI</code>。</li></ul>
    </div>
  </details>
  <footer class="row"><span>月光森林　/　普通主线 01　·　离线分析</span><a href="#top">返回顶部 ↑</a></footer>
</main>
<script id="source-data" type="application/json">@@DATA@@</script>
<script>@@JS@@</script>
</body></html>
