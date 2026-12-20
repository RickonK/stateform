# Stateform

[English](README.md) · 简体中文

用 React 和 SVG 显示 AI 智能体的 23 种状态。选定风格后，更新 `state` 就能让图标从思考切换到检索、执行或完成。10 种风格共用一套动效时钟，无需额外的动画库。

![10 种风格在 thinking 状态下的实际效果](docs/assets/styles.png)

## 安装

在**要接入组件的 React TypeScript 项目**中执行安装命令，不要在 Stateform 仓库中执行。如果项目还没有 `components.json`，先运行 `npx shadcn@latest init`。示例假设 `@/` 指向项目根目录或 `src/`。

从 [public/r](public/r) 选择一个 JSON 文件，在 GitHub 上点击 **Download raw file**，保存到目标项目根目录。私有仓库需要访问权限。JSON 已包含组件源码，不用启动服务。

### 安装全部风格

如果需要通过 `variant` 切换风格，或使用带文字的徽章，请下载 [stateform.json](public/r/stateform.json)。

```sh
npx shadcn@latest add ./stateform.json
```

```tsx
import { Stateform, StateformBadge } from "@/components/stateform";

export function AgentStatus() {
	return (
		<>
			<Stateform state="thinking" variant="iris" size={32} />
			<StateformBadge state="searching" variant="orbit" label="正在搜索文件" />
		</>
	);
}
```

### 只安装一种风格

从下表选择文件。例如，下载 [stateform-iris.json](public/r/stateform-iris.json) 后，运行下列命令，只安装 Iris 和它需要的引擎文件。

```sh
npx shadcn@latest add ./stateform-iris.json
```

```tsx
import { StateformIris } from "@/components/stateform/renderers/iris";

export function AgentStatus() {
	return <StateformIris state="thinking" size={32} />;
}
```

换风格时，替换文件名和导入路径中的 `iris`，并使用同一行的组件名。单风格包**不包含** `@/components/stateform/index.ts`、`Stateform` 或 `StateformBadge`。

| 风格 ID | 安装文件 | 组件名 |
| --- | --- | --- |
| `lattice` | [stateform-lattice.json](public/r/stateform-lattice.json) | `StateformLattice` |
| `prism` | [stateform-prism.json](public/r/stateform-prism.json) | `StateformPrism` |
| `nest` | [stateform-nest.json](public/r/stateform-nest.json) | `StateformNest` |
| `mondrian` | [stateform-mondrian.json](public/r/stateform-mondrian.json) | `StateformMondrian` |
| `hex` | [stateform-hex.json](public/r/stateform-hex.json) | `StateformHex` |
| `isometric` | [stateform-isometric.json](public/r/stateform-isometric.json) | `StateformIsometric` |
| `signal` | [stateform-signal.json](public/r/stateform-signal.json) | `StateformSignal` |
| `orbit` | [stateform-orbit.json](public/r/stateform-orbit.json) | `StateformOrbit` |
| `iris` | [stateform-iris.json](public/r/stateform-iris.json) | `StateformIris` |
| `flux` | [stateform-flux.json](public/r/stateform-flux.json) | `StateformFlux` |

CLI 会把源码写入 `components/stateform/` 或 `src/components/stateform/`。安装后可以删除下载的 JSON。不同风格共用引擎文件，如果你改过源码，请在确认覆盖前检查差异。

### 从展示站安装

想先预览动效，可以[在本地启动展示站](#本地开发)。打开 `/install`，选择风格和包管理器。保持展示站运行，另开终端，在目标项目中执行复制的命令。例如，展示站运行在 3000 端口时，以下命令**任选一条**：

```sh
npx shadcn@latest add http://localhost:3000/r/stateform-iris.json
pnpm dlx shadcn@latest add http://localhost:3000/r/stateform-iris.json
bunx --bun shadcn@latest add http://localhost:3000/r/stateform-iris.json
```

请使用目标项目所在终端能访问的地址。如果链接返回登录页或 HTML 而非 JSON，请改用本地文件安装。

## 组件参数

只有 `state` 必填。所有风格都支持下表中的状态。`Stateform` 和 `StateformBadge` 还接受[状态别名](registry/stateform/engine/types.ts)，例如 `reasoning` 对应 `thinking`，`done` 对应 `success`。

| 场景 | 状态 |
| --- | --- |
| 待命与输入 | `idle`、`listening`、`uploading`、`paused` |
| 上下文与记忆 | `reading`、`memory`、`compacting` |
| 推理与规划 | `thinking`、`planning`、`verifying` |
| 检索与浏览 | `searching`、`browsing` |
| 执行与协作 | `streaming`、`coding`、`executing`、`tool-calling`、`delegating` |
| 人机交互 | `approval`、`asking` |
| 结果与异常 | `success`、`warning`、`error`、`cancelled` |

- `size` 接受像素数值或 CSS 尺寸。`Stateform` 默认为 32 像素，风格默认为 `lattice`。徽章使用 `iconSize`，默认为 18 像素，胶囊样式依赖 Tailwind CSS。
- 用 `color` 覆盖继承的 `currentColor`。全量包支持 `tone="semantic"`，可按状态配色。自定义无障碍标签时，`Stateform` 使用 `aria-label`，单风格组件使用 `ariaLabel`。
- 用 `speed`、`damping`、`weight`、`contrast` 和 `intensity` 调整速度、阻尼、粗细、对比度和活跃程度。各风格的[密度档位](registry/stateform/engine/fields.ts)不同。
- `paused` 属性冻结当前帧，`state="paused"` 则表示智能体已暂停。图标离开视口后停止更新。系统开启“减少动态效果”时，图标显示静态姿态。

## 本地开发

使用 Node.js 22 或更高版本和 npm。在克隆的 **Stateform 仓库**根目录执行：

```sh
npm ci
npm run dev
```

打开 Next.js 输出的地址。在 `/` 浏览风格，在 `/workflows` 预览连续状态，在 `/install` 复制安装命令。

修改 [registry/stateform](registry/stateform) 和 [registry.json](registry.json) 后，重新生成 `public/r/`，再依次运行检查：

```sh
npm run registry:build
npm run test:install
npm run test:motion
npm run typecheck
npm run build
```

`test:install` 会在独立临时项目中调用 shadcn CLI，编译安装后的示例，逐个渲染每种风格的全部状态，结束后自动清理临时项目。关键帧对照和新增风格的步骤见[设计与扩展指南](docs/design.md)。
