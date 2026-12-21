# Stateform

[English](README.md) · 简体中文 · [在线预览](https://stateform.vercel.app) · [工作流演示](https://stateform.vercel.app/workflows) · [设计规范（英文）](DESIGN.md)

Stateform 是一套用几何变换表现 AI 智能体工作状态的 React 动效组件。每种风格从一条简单的几何规则出发，让同一个图形在 23 种状态之间连续变形。

## 几何变换的数学之美

一个菱形，怎样变成圆，再变成方形？

在 [Nest](https://stateform.vercel.app/styles/nest?state=memory) 里，每一层轮廓都是一条超椭圆。把横轴和纵轴的半径都设为 1，曲线就由一个指数决定：

$$
|x|^n + |y|^n = 1
$$

当 $n = 1$ 时，四条直边围成菱形。随着 $n$ 增大，尖角逐渐变圆，直边向外鼓起。到 $n = 2$ 时，轮廓恰好是圆。继续增大 $n$，四边又慢慢变平，圆角方形浮现出来。

![指数从 1.08 增至 5.6 再回落，Nest 的轮廓在菱形、圆和圆角方形之间连续变换。](docs/assets/nest.gif)

动图让指数在五个状态的[目标值](registry/stateform/engine/fields.ts)之间往返，保持大小和朝向不变。试着在 Nest 里从记忆（Memory）切到压缩（Compacting），趁轮廓还没变方时切回待机（Idle）。曲线会从当下的弧度接着变圆。**这种连续变化的美，在于起点、终点和中途的每一帧，都能用同一个方程画出来。**

## 十四种风格，十四条几何规则

下图演示了「思考」如何在晶面、柱阵、轨道与液滴间展开。包括 [Strata](https://stateform.vercel.app/styles/strata)、[Geodesic](https://stateform.vercel.app/styles/geodesic)、[Gimbal](https://stateform.vercel.app/styles/gimbal) 与 [Mobius](https://stateform.vercel.app/styles/mobius) 在内，所有风格都通过各自的几何不变量读取同一个底层场。

![十种风格同步演示「思考」：晶面明暗交错，柱体起伏，轨道上的点旋转，液滴聚合又分开。](docs/assets/styles.gif)

| 风格 | 图形怎样变化 |
| --- | --- |
| [Lattice](https://stateform.vercel.app/styles/lattice) | 格点固定。改变每个单元的圆角半径，再旋转 45°，圆点就能过渡为菱形。 |
| [Prism](https://stateform.vercel.app/styles/prism) | 等边三角形拼成六边形。朝向相反的切面以不同速度亮起，光便掠过晶面。 |
| [Nest](https://stateform.vercel.app/styles/nest) | 层层超椭圆共用一个指数，层间距依次收放，涟漪沿轮廓向外传递。 |
| [Mondrian](https://stateform.vercel.app/styles/mondrian) | 外框大小不变。每一行、每一列按比例重新分配空间，彼此让出位置。 |
| [Hex](https://stateform.vercel.app/styles/hex) | 六边形绕中心逐圈排列。镜面原地缩放，收小时亮度稍晚退去。 |
| [Isometric](https://stateform.vercel.app/styles/isometric) | 把平面上每一点的强度映射为柱高，起伏的波面便有了立体的轮廓。 |
| [Signal](https://stateform.vercel.app/styles/signal) | 把每一列压成一条竖线。强度决定线的长短，重心决定它上下移动的方向。 |
| [Orbit](https://stateform.vercel.app/styles/orbit) | 椭圆轨道一边倾斜，一边伸缩。即使轨道在变，每颗点仍沿自己的曲线运行。 |
| [Iris](https://stateform.vercel.app/styles/iris) | 相邻叶片共用一条分界线。各条边向内推移，中央的多边形就收成一个光点。 |
| [Flux](https://stateform.vercel.app/styles/flux) | 叠加每颗液滴向外衰减的影响，沿同一个数值描出等值线。两滴靠近时，轮廓自然连成一片。 |
| [Strata](https://stateform.vercel.app/styles/strata) | 半透明超椭圆薄片沿中轴层叠悬浮，在 2.5D 空间中随场强升降、错切、旋转并连续变形。 |
| [Geodesic](https://stateform.vercel.app/styles/geodesic) | 3D 柏拉图多面体晶面沿各自法线径向呼吸，在外接球参照环内翻转、倾斜并随状态收合。 |
| [Gimbal](https://stateform.vercel.app/styles/gimbal) | 同心嵌套 3D 环通过正交枢轴销物理铰接，以平滑解析椭圆弧与陀螺惯性级联呈现立体进动与锁定。 |
| [Mobius](https://stateform.vercel.app/styles/mobius) | 单一不断裂的 3D 莫比乌斯带沿精确轮廓折线拆分为丝滑贝塞尔曲面，在扭转与呼吸中传递连续能量波。 |

在[画廊里切到「压缩」](https://stateform.vercel.app/?state=compacting)，可以同时看到 Iris 收小孔径、Nest 收紧层距、Flux 聚拢液滴、Strata 将悬浮薄片压紧成叠、Geodesic 收合 3D 晶面、Gimbal 折收铰接环、Mobius 收束扭带。把颜色拿掉，向内收拢的动作依然清楚。Stateform 默认继承文字颜色，用 React、TypeScript 和 SVG 绘制，无需额外的动画库。

## 设计语言

Stateform 的全部造型与动效准则沉淀在 [DESIGN.md](DESIGN.md) 中：**几何决定什么保持不变，状态决定变化如何起止，光学与动力学工艺决定它是否鲜活。**

- **同一数学场，连续可打断** — 十四种风格共享同一个 `[-1, 1]²` 能量、曲率与朝向场 `(e, rx, rot)`。在动作中途切换状态时，图形始终从当前姿态平滑转向，绝不跳回初始帧。
- **物理与建筑原型，拒绝图表与具象符号** — 每种风格都在统一的 `100 × 100` 画布上构建独立的光学或建筑器物，避免退化为折线图、菜单杠，也不用对勾或叉号替代终态动效。
- **单色墨水，多层光感** — 全程仅使用 `currentColor`，即便去掉透明度变化也能靠轮廓读懂状态，同时借由明暗梯度、受光渐变与细微参照线（`0.08–0.10`）营造单色下的空间层次。
- **符合材质直觉的动力学** — 不做千篇一律的线性阻尼，而是为不同材质保留物理手感：`Hex` 的光学余光、`Isometric` 与 `Strata` 的下落重力、`Lattice` 与 `Prism` 的多通道错峰跟随，以及 `Orbit`、`Iris`、`Flux` 的速度积分制动。

完整的视觉 Token、工程公理、23 种状态节律表以及新风格准入规范，详见 [DESIGN.md](DESIGN.md)。

## 在 React 中使用

在已初始化 shadcn 的项目中，一条命令安装全部风格：

```sh
npx shadcn@latest add https://stateform.vercel.app/r/stateform.json
```

```tsx
import { Stateform } from "@/components/stateform";

export function AgentStatus() {
	return <Stateform variant="iris" state="searching" size={32} />;
}
```

只需一种风格？在[安装页](https://stateform.vercel.app/install)选择风格，复制对应的命令和 React 示例。

## 本地开发

依次运行 `npm ci` 和 `npm run dev`。在 `/` 对比风格，在 `/workflows` 观察一段完整任务，在 `/install` 复制单风格示例。

修改[组件源码](registry/stateform)后，先运行 `npm run registry:build`，再执行 `npm run test:install` 和 `npm run test:motion`。设置 `STATEFORM_REGISTRY_URL` 可测试线上安装，地址末尾保留斜杠。
