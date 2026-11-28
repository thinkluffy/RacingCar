# Sunset Circuit · 落日赛道

一款基于 Three.js 的低多边形网页赛车游戏，包含峡谷、大奖赛、山地和海岸四条赛道。[在线试玩](https://www2.cyslabs.com/)

## 本地运行

在仓库根目录执行 `npm run dev`，然后打开[本地游戏](http://localhost:4173/)。开发环境使用 Node.js、npm 和 Python 3，游戏依赖已随源码提供。

## 项目目录

| 路径 | 用途 |
| --- | --- |
| `src/game/` | 游戏代码、页面、音频和 Three.js |
| `src/tests/` | 赛道、车辆物理和比赛流程测试 |
| `src/build.mjs` | 静态资源构建脚本 |
| `output/web/` | 构建生成的可部署网站 |
| `doc/` | 驾驶说明和预览图 |

## 验证和构建

```sh
npm run check
npm test
npm run build
```

将 `output/web/` 中的文件部署到 Nginx 的站点目录。原有 Sites 工作流使用 `npm run build:sites`，按托管配置生成 `dist/`。

[驾驶说明](doc/game.md) · [游戏预览](doc/sunset-circuit-preview.jpg)
