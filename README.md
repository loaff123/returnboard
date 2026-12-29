# ReturnBoard

[Plan a return leg · 在线排程](https://loaff123.github.io/returnboard/)

Ten players, nine rounds each way. The club needs the return of block 7 in slot 5. A rematch must be at least five rounds after the first meeting. Of 9,600 legal return orders, seven avoid three consecutive games of the same colour and achieve the lowest remaining break count.

ReturnBoard lets a tournament organiser test **every additional date lock** before committing to one. The opponent groups stay together. Both players switch colours in their return game. Everything runs on your device.

## Try a decision

Run the default example offline with Node 22.12 or newer.

```sh
node cli.mjs > calendar.json
node cli.mjs --verify calendar.json
```

The first optimal return order is **3 2 5 4 7 6 1 9 8**. It has zero same-colour triples and 26 breaks. A break is a pair of consecutive games with the same colour for one player. Four in a row count as two triples and three breaks. [Full example report](evidence/club.json)

For the browser tool run `python3 -m http.server 3000 --bind 127.0.0.1` here and visit <http://127.0.0.1:3000/>. Start with the club scenario.

1. In the first row of the grid, select block 3. Three of the seven optimal calendars start there. Block 5 preserves the other four.
2. Select block 4 instead. Its best possible score is zero triples and 30 breaks. Inspect the player numbers before selecting **Pin here**. Use **Unpin** to undo it.
3. Use the arrow keys to explore other cells. Export board assignments as CSV or save the analysis as JSON. The CLI can replay the JSON, including every cell. A replay checks consistency, not the origin of the data.

## Your draw

A block number is a round ID in the [FIDE Berger tables](https://handbook.fide.com/chapter/C05Annex1). Player numbers are draw lots, not names. Save this input as club.json and run `node cli.mjs club.json`.

```json
{"n":10,"first":[1,2,3,4,5,6,7,8,9],"gap":5,"pins":[0,0,0,0,7,0,0,0,0]}
```

Use an even field of 4–16 players. The first leg must use each ID once. A zero leaves the return slot free. Other pins must be unique. Gap is the minimum difference between the two round numbers, from 1 to n−1. A gap of 1 allows an immediate rematch. Infeasible inputs with valid syntax return ok=false and a reason. Malformed inputs fail. Use `node cli.mjs --batch` for a trusted JSON array on standard input.

The solver minimises all players' three-game same-colour windows, then total breaks, across both legs. It displays the numerically lexicographically first tied order. It does not optimise the first leg, individual worst-case fairness or venue constraints. There are no byes or Swiss pairings. The dates in the examples are hypothetical. Check event rules and communicate restrictions before the draw.

## Reproduce

With Node and Python 3.10+ run `sh tests/run.sh` offline. Full checks also need Chromium at /usr/bin/chromium (override with CHROMIUM) and locked test dependencies.

```sh
npm ci --ignore-scripts --no-audit --no-fund
BENCH=1 BROWSER=1 sh tests/run.sh
```

[Technical report and handbook comparison](REPORT.md) · [Acceptance checks](ACCEPTANCE.md) · [Measurements](evidence/run.txt) · [MIT licence](LICENSE)

## 简体中文

对于十人国际象棋双循环赛，若第 7 配对组必须排在第二循环第 5 轮，两次交手至少相差 5 轮，共有 9,600 种可行顺序。其中 7 种能避免三连同色，并把相邻同色总数降至 26。默认显示编号按字典序最小的一种，即 **3 2 5 4 7 6 1 9 8**。

在源码目录运行 `node cli.mjs > calendar.json` 可离线计算，使用 `node cli.mjs --verify calendar.json` 复核整份报告。也可将上面的输入保存为 club.json，运行 `node cli.mjs club.json`。复算只验证文件内部一致性。

运行 `python3 -m http.server 3000 --bind 127.0.0.1`，打开 <http://127.0.0.1:3000/> 后切换简体中文。在试算表第一行分别选第 3、5、4 组。第 3 组保留 3 种最优方案，第 5 组保留另外 4 种。第 4 组也能避免三连同色，但相邻同色总数增至 30。可用方向键浏览，锁定或解锁，再导出逐台配对 CSV 和 JSON 报告。

支持 4 到 16 人的偶数参赛规模。配对组编号来自 FIDE 贝格尔表，组内对手固定，第二次交手双方换色。首循环填写不重复的组号，第二循环各位置填锁定组号或 0。轮差是两次交手的轮次编号之差，1 允许连续两轮交手。先最小化全体棋手的三连同色次数，再最小化相邻同色次数，跨循环也计入。连续四次同色算两组三连和三对相邻同色。

工具不会调整已给定的首循环，也不处理轮空、瑞士制、场地限制或个人最坏情况。示例为排程情境，未经官方赛事认证。正式使用前请核对规则。使用 Node 和 Python 3.10+ 运行 `sh tests/run.sh` 即可离线复核。完整性能与浏览器检查命令见英文部分。
