# 关卡图鉴的生成与校验

浏览成品只需打开根目录的 [index.html](../index.html)。如果只想在另一台电脑上查看关卡，把整个目录复制过去即可。精简离线包省去了生成程序，完整代码位于 [Moonlight-Level-Atlas](https://github.com/Justin-sky/Moonlight-Level-Atlas)。

## 只打包已有页面

在完整仓库的根目录运行下列命令。它按目录索引收集静态文件，检查关卡、分类与布阵数量，并将归档中每个文件的 SHA-256 与写入时的原文比对。核对全部通过后才替换根目录的 `Moonlight-Level-Atlas.zip`。压缩包不含缓存、Git 元数据和游戏运行库。

```powershell
python -I -X utf8 build/package.py
```

## 重新提取战斗记录

此步骤面向持有配套工程的维护者。把完整仓库与 `UnityVisual`、`UnityPort` 放在同一个父目录下。提取器读取两份工程中的本地表格、地图、已编译的战斗模块、验收清单以及行动记录。三份清单是 `UnityVisual/Documentation/Checks` 下的 `NormalStages.tsv`、`HardStages.tsv` 和 `ModeDetails.tsv`。

下面的命令在仓库根目录的 PowerShell 中执行。生成时使用了 .NET SDK 9、Node.js 24 和 Python 3.13。项目文件中 `Logic` 默认指向 Unity 工程的 `Library/ScriptAssemblies`，`Modules` 默认采用 Unity 2022.3.60f1c1 安装目录。可在构建时用 `-p:Logic=...` 与 `-p:Modules=...` 覆盖它们。

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:ATLAS_CACHE = Join-Path $PWD 'build/cache'
$artifacts = Join-Path $env:ATLAS_CACHE 'compiled'
dotnet build build/probe/Atlas.csproj --artifacts-path $artifacts -c Release -v:q -p:ImportDirectoryBuildProps=false -p:ImportDirectoryBuildTargets=false
$atlas = Join-Path $artifacts 'bin/Atlas/release/Atlas.dll'
dotnet $atlas .. list
dotnet $atlas .. pilot 0 1
dotnet $atlas .. collect 0 1
python -I -X utf8 build/tables.py
node build/compact.cjs 0 1
python -I -X utf8 build/render.py
node build/references.cjs
python -I -X utf8 build/rules.py
node build/measure.cjs 0 1
node build/measure.cjs
python -I -X utf8 build/thumbs.py
python -I -X utf8 build/overviews.py
node build/jobs.cjs 0 1
dotnet $atlas .. lab 0 1
node build/labs.cjs 0 1
python -I -X utf8 build/render.py library
python -I -X utf8 build/share.py
python -I -X utf8 build/share_formations.py
```

* `list` 核对玩法、编号与地图组合。`pilot` 用配套工程的规划器计算专项玩法的输入。主线沿用工程里的行动记录。`collect` 用本地战斗模块逐帧复演，核对结算、帧数、击杀及伤害。
* `compact.cjs` 对记录编码并反向解码核对。统计卡片来自 `measure.cjs`，玩法参数来自 `rules.py`。第二次不带参数的 `measure.cjs` 负责合并统计。
* `jobs.cjs` 只为支持独立切换的候选阵容建立任务。每个任务重置到对应段落，按该段原始方向输入试演，到清场、失败、选择或时长上限时结束。没有已录战斗输入的组合仅保留出生信息。
* `render.py library` 在试演完成后更新入口。`share.py` 和 `share_formations.py` 分别共享关卡与候选阵容的相同记录，逐页验证合并后的数据。要重写所有页面，先运行 `render.py rebuild`，最后再执行这两步。
* `0 1` 表示只用一个进程。支持分片的程序可分别传入 `0 4`、`1 4`、`2 4`、`3 4`，同一阶段全部完成后再进入下一个阶段。提取过程会复用 `build/cache` 下的已有结果。更换配置版本时应先备份并移走旧缓存，避免旧记录混入。
* 普通主线 230 章的动态回放、压力图和心流曲线在 `first/`。运行 `python -I -X utf8 first/build/generate.py` 时，脚本读取本地工程、首章轨迹、候选试演和逐波笔记，复用 `first/index.html` 中的回放，并输出三份首章 CSV。安装 Playwright 与 Chromium 后，运行 `node first/build/check.cjs` 逐章检查图表与回放联动。
* 如需重新录制全主线，先运行 `dotnet run --project first/build/trace/ReplayProbe.csproj -c Release -- .. build/cache/campaign --campaign`，再用 `python -I -X utf8 first/build/pack.py build/cache/campaign` 打包（需 NumPy）。此后 `generate.py` 优先读取 `first/build/recordings/` 下的本地压缩文件。

## 发布和验证

GitHub Pages 从 `main` 分支根目录发布。根目录的 `.nojekyll` 让 GitHub 直接托管已经生成的静态内容。发布前先做完两步数据共享，确保站点低于 [GitHub Pages 的体积上限](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)。

在完整仓库中，可以先用下列命令测试本地界面。它检查关卡检索、CSV 下载、两关对照、追踪目标坐标是否随播放变化、地图图层、布阵切换、图表选择和小屏布局。清除环境变量 `ATLAS_URL` 后会从本地读取。

```powershell
node build/site-check.cjs
$env:ATLAS_URL = 'https://justin-sky.github.io/Moonlight-Level-Atlas/'
node build/site-check.cjs quick
Remove-Item -LiteralPath Env:ATLAS_URL
```

以下命令利用提取缓存对全部关卡和布阵逐一检查。

```powershell
node build/audit.cjs 0 1
node build/browser.cjs 0 1
node build/lab-browser.cjs 0 1
```

数据核对依赖上述提取缓存。后两条命令还需要本机 Chrome 和可供 Node.js 使用的 Playwright，可通过环境变量 `CHROME_PATH` 和 `PLAYWRIGHT_PATH` 指定路径。浏览器测试禁用网络访问，直接打开本地文件，逐段切换并检查地图、进度和候选阵容。结果写入 `build/cache/logs` 与 `build/cache/lab-ui`。本次检查范围见 [验证记录](../CHECKS.md)。
