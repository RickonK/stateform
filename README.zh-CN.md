# Stateform

[English](README.md) · 简体中文 · [设计与扩展指南](docs/design.md)

同样是等十秒，智能体可能正在思考、检索，也可能早就停下来等你确认。只看一个转圈的图标，很难知道自己该继续等，还是该接手。Stateform 用不同的动作节奏区分这些时刻。

## 设计语言

**用形态认出智能体，用动作读懂它正在做什么。** 一次任务里，图标可以始终是同一个光圈。思考时，Iris 的叶片绕着稳定的中心起伏。开始检索，孔径偏向一侧。压缩上下文时，叶片向内合拢，只留一个光点。

![十种风格都在表达思考，从变化的格点到相连的液滴](docs/assets/styles.png)

图里的十种风格都在表达 `thinking`。仔细看，每种风格都有一处不变的结构。Hex 的镜面无论怎样开合，都留在各自的蜂巢格里。Orbit 的点始终沿轨道运行。Flux 的液滴可以连成一片，中心的排列次序却不会变。

### 读懂动作的节奏

试着先关掉颜色，只看动作从哪里开始、往哪里走、在哪里停。有时，多停半拍，就能区分智能体是在忙，还是在等你。

| 状态 | 观察动作 |
| --- | --- |
| 思考 `thinking` | 多处同时起伏，中心比外围安静。 |
| 检索 `searching` | 一个明确的亮点扫过，身后留下一小段余光。 |
| 调用工具 `tool-calling` | 信号送到另一端，停一下，再沿原路返回。 |
| 等待确认 `approval` | 形态缓慢舒展，在最高处停留，等你回应。 |
| 成功 `success` | 从中心向外舒展一次，随后停稳。 |
| 出错 `error` | 急停，短暂恢复，再轻轻回缩一次。 |

再试着固定状态，切换风格。压缩上下文时，Iris 收小孔径，Nest 把层层外壳拉向中心，Flux 的液滴聚到一起。即使形状完全不同，你依然能从向内收紧的动作里认出 `compacting`。

### 同一套节奏如何驱动十种形态

[动效引擎](registry/stateform/engine/fields.ts)描述某个时刻、某个位置有多活跃。SVG 渲染器把活跃程度转成具体的变化，例如柱体抬起的高度，或叶片转过的角度。[共享时钟](registry/stateform/engine/use-clock.ts)负责衔接前后两个状态。图标离开视口后停止更新；系统开启“减少动态效果”时，每种状态都有对应的静态姿态。

Stateform 用 React 和 TypeScript 实现了 [23 种智能体状态](registry/stateform/engine/types.ts)，不依赖额外的动画库。

## 在 React 中使用

在已初始化 shadcn 的项目中，一条命令安装全部风格：

```sh
npx shadcn@latest add https://raw.githubusercontent.com/RickonK/stateform/main/public/r/stateform.json
```

```tsx
import { Stateform } from "@/components/stateform";

export function AgentStatus() {
	return <Stateform variant="iris" state="searching" size={32} />;
}
```

只装一种风格时，把 `stateform.json` 换成[对应的文件名](public/r)，例如 `stateform-iris.json`。从 `@/components/stateform/renderers/iris` 导入 `StateformIris`，省略 `variant`。

## 本地开发

依次运行 `npm ci` 和 `npm run dev`。在 `/` 对比风格，在 `/workflows` 观察一段完整任务，在 `/install` 复制单风格示例。

修改[组件源码](registry/stateform)后，先运行 `npm run registry:build`，再执行 `npm run test:install` 和 `npm run test:motion`。设置 `STATEFORM_REGISTRY_URL` 可测试线上安装，地址末尾保留斜杠。
