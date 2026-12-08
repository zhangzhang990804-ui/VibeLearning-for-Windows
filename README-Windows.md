# Vibe Learning for Windows

把自己想弄懂的一个问题问出来，AI 一边讲、一边给你画一张图；哪句没懂，选中它接着问。
所有东西都跑在你自己电脑上，学习记录存在本机，不上传。AI 用的是 DeepSeek 的接口（要你自己的 API Key）。

这个包是社区做的 Windows 版：自带 Node 运行时，不用另外装 Node，也不用装 Claude Code。

## 安装（三步）

1. 把压缩包整个解压到任意文件夹（**不要只双击压缩包里面的文件**，要真的解压出来）。
2. 双击 `安装.bat`。会弹出黑色窗口，问你要 DeepSeek 的 API Key：
   - 打开 https://platform.deepseek.com/api_keys ，点「创建 API key」，复制那串 `sk-` 开头的
   - 粘进窗口，回车
3. 装完会自动打开浏览器。以后每次用：双击桌面上的「Vibe Learning」。

装完的样子：

- 程序：`%LOCALAPPDATA%\VibeLearning\`（约 91 MB）
- 学习记录：`%USERPROFILE%\.vibe-learning\`（你的问答都在这，删程序不会删它）
- 桌面和开始菜单里各有一个「Vibe Learning」

## 用起来

- 首页写一句话，比如「利息是怎么一年年滚起来的」，回车，等它写。
- 每段回答右边有一张图，讲的是有先后的过程时，图会分几页亮出来，跟着话走。
- 哪段没看懂：用鼠标选中那段，浮出来的小条上点「问 AI」，就在旁边接着问。
- 左边的目录、顶上的地图，记着你是一路怎么问下来的。
- 想检查自己懂没懂：点白框右上角的图标，用自己的话复述，AI 会把你讲的画出来、和正确的比、再改。

## 换 Key / 换模型

编辑 `%USERPROFILE%\.vibe-learning\settings.json`：

```json
{
  "deepseekApiKey": "sk-你的新key",
  "deepseekModel": "deepseek-chat",
  "deepseekBaseUrl": "https://api.deepseek.com"
}
```

存盘后刷新网页就行，不用重装。没配 Key 的时候，页面会直接告诉你缺什么。

## 打不开 / 用不了

| 现象 | 怎么办 |
|---|---|
| 双击图标，浏览器没动静 | 双击程序目录里的 `启动.bat`，能看到报错；或者先在任务管理器里结束 node.exe 再试 |
| 页面显示「连不上本机服务」 | 服务没起来。双击桌面图标重新打开 |
| 提问后提示 Key 不对 | 编辑 settings.json 里的 `deepseekApiKey` |
| 一直转圈没回答 | 多半是网络/代理到 api.deepseek.com 不通，开代理再试 |
| 端口 4178 被别的程序占了 | 设置环境变量 `VIBE_LEARNING_PORT=4188` 再启动 |

## 卸载

双击程序目录里的 `卸载.bat`。程序删掉，学习记录留在 `%USERPROFILE%\.vibe-learning\`，想留想删随你。

## 许可

本体来自 https://github.com/Tasihi89/vibe-learning ，MIT 许可，见随包的 `LICENSE`。
Windows 移植版只改了启动方式与 AI 后端（DeepSeek 接口），其余逻辑与界面仍是原作者的。
自带的 Node 运行时按其自身许可分发（见 `node/LICENSE-node.txt`）。

特别感谢原作者 **Tasihi89** 把 [vibe-learning](https://github.com/Tasihi89/vibe-learning) 以 MIT 许可开源——项目的思路、回答与画图的规矩、绝大部分代码都是他写的。这个 Windows 版只改了启动方式和 AI 后端。
