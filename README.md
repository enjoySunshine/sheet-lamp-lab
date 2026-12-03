# sheet-lamp-lab

A lamp wall that places harbors on a world sheet.

同一座港口在**整数缩放**与**带小数缩放**下投出的格子不一样；本仓库在
`SphericalMercator` 投影之上加了一层「灯墙底图」模型，把题面里的每一档落点
同时留档、逐值自检，并生成可浏览的灯墙海报。

## 运行

```bash
npm test                 # 原有 SphericalMercator 测试 + 灯墙标定测试（22 项）
npm run build:wall       # 跑 37 项标定自检并生成产物
```

构建产物（均在仓库根目录）：

- `lamp-wall.json` —— 全档位落点清单：z5 三个整数港口点、z5.5 东港小数点、
  z3 越过 180° 船只的普通截断版与继续铺版、北角顶边裁剪、512px 墙直接投影、
  样例瓦 XYZ/TMS bbox、海域盖瓦范围与米制投影。
- `lamp-wall-layout.svg` —— 六面板中文灯墙底图海报（1760×3760）。
- `index.html` —— 内嵌海报与全部数据表、自检清单的浏览页。

## 代码

- `src/index.js` —— `SphericalMercator`（900913 球面墨卡托，整数缩放取整、
  小数缩放保留小数、`antimeridian` 两版、XYZ/TMS 瓦块换算）。
- `src/lamp-wall.js` —— `LampWall` 灯墙模型、`buildLampWall()` 清单、
  `verify()` 题面标定自检（37 项，不符即抛错）、`rawPixel()` / `clipToWall()`。
- `src/lamp-wall-view.js` —— `renderLampWallSvg()` / `renderLampWallHtml()`。
- `scripts/build-lamp-wall.mjs` —— 构建入口（零第三方依赖）。
- `test/lamp-wall.test.js` —— 题面全部数字的回归断言。

## 留档的四条不变量

1. 缩放 5（256px）三个整数点：西港 `[1311, 3166]`、东港 `[7275, 3228]`、南港 `[4517, 4917]`。
2. 缩放 5.5 东港小数点：`[10288.3345, 4565.2286]`（原值 `10288.3345269…, 4565.2285645…`），反投严格回到 `139.7, 35.6`。
3. 经度 190、纬度 12 的船在缩放 3 的两版灯墙上横坐标分别是 `2048`（普通墙截断）与 `2105`（跨 180 继续铺，差 57），竖均为 `955`。
4. 北角 `(10, 89)` 在缩放 3 的像素竖为 `-521`，保留负坐标并在灯墙顶边 `y=0` 处裁剪，画出顶边外面即停。

## License

BSD-3-Clause（见 `LICENSE.md`，沿用 sphericalmercator）。
