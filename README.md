# 对齐一下：大厂模拟器

一个讽刺互联网大厂日常的网页文字游戏。选公司、选岗位，在园区里走动、开会、造增量、说服业务方、催审批、抢排期，争取绩效和晋升，也可能背上 M- 被优化。

公司、人物和情节都是虚构的。

## 运行

纯静态网页，没有依赖，也不需要构建。

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。

## 部署到 Vercel

在 Vercel 导入这个仓库，Framework Preset 选 Other，Build Command 和 Output Directory 留空，直接部署。之后每次推送到 `main` 都会自动更新。

## 文件

| 文件 | 内容 |
| --- | --- |
| `data.js` | 公司、岗位、人物、话术等设定 |
| `events.js` | 随机事件和对话 |
| `engine.js` | 规则、数值、绩效、晋升、结局 |
| `map.js` | 园区地图 |
| `ui.js`、`style.css` | 界面 |

## 微信小游戏版

`minigame/dist` 可以直接导入微信开发者工具（选“小游戏”，填自己的 AppID）。它和网页版共用剧情和规则，改完根目录的源码后运行 `python3 minigame/build.py` 重新生成。上架流程见 [上架步骤](minigame/上架步骤.md)。

## 其他

存档保存在浏览器本地。“自己打字和 NPC 对话”依赖 claude.ai 的运行环境，在其他网址上会自动隐藏，其余玩法不受影响。
