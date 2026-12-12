# 风暴归航 · Storm Oar

[出海](https://awaity.github.io/storm-oar/)

划过 272 米风暴海面，进入灯塔前两盏港灯之间的航道。横流会把船推偏，接近终点时若偏离过远，仍需转向靠岸。船体耐久上限为 4，每撞一次礁石扣 1，经过发光浮标可恢复 1。每个浮标只能使用一次。

| 操作 | 电脑 | 手机 / 平板 |
| --- | --- | --- |
| 向前划 | 空格、W、↑ 或按住画面中间 | 中间按钮或按住画面中间 |
| 调整航向 | A / D、← / →，或按住画面两侧 | 左右按钮或按住对应一侧 |
| 暂停 / 静音 | P、Esc / M | 右上角控件 |

长按可连续划桨。遇到大浪时参考远处灯塔的位置。系统开启减少动态效果时，游戏会减轻镜头摇摆、关闭闪电。

## 开发与发布

Vue、TypeScript、Vite 和 Three.js 独立项目。需要 Node.js 22.18+、pnpm 11.23 和 WebGL 2 浏览器。逻辑和引擎使用 TypeScript 7，`tools` 隔离模板检查器所需的 TypeScript 6。

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
pnpm exec playwright install --with-deps chromium
pnpm smoke
```

`pnpm test` 验证完整航线、触礁、修复和进港。`pnpm smoke` 在桌面与手机横竖屏运行构建产物、采样画布并截图到 `test-results/`。`pnpm deploy` 将静态产物推送至 `origin` 的 `gh-pages` 分支根目录，GitHub Pages 使用该目录发布。

天空、浪纹、船艏与船桨纹理由项目提供的 `game3.gif` 分层处理。波浪由着色器实时计算，航行由玩家控制。最快用时和静音偏好只保存在浏览器本地。
