# Stateform

[English](README.md) · 简体中文 · [在线预览](https://stateform.vercel.app) · [工作流演示](https://stateform.vercel.app/workflows) · [设计与扩展指南](docs/design.md)

Stateform 是一套用几何变换表现 AI 智能体工作状态的 React 动效组件。每种风格从一条简单的几何规则出发，让同一个图形在 23 种状态之间连续变形。

## 几何变换的数学之美

一个菱形，怎样变成圆，再变成方形？

在 [Nest](https://stateform.vercel.app/styles/nest?state=memory) 里，每一层轮廓都是一条超椭圆。把横轴和纵轴的半径都设为 1，曲线就由一个指数决定：

$$
|x|^n + |y|^n = 1
$$

当 $n = 1$ 时，四条直边围成菱形。随着 $n$ 增大，尖角逐渐变圆，直边向外鼓起。到 $n = 2$ 时，轮廓恰好是圆。继续增大 $n$，四边又慢慢变平，圆角方形浮现出来。

![Nest 的五组实际指数：从记忆时的 1.08、上传时的 1.45，到待机时的 2、暂停时的 3.6 和压缩时的 5.6](docs/assets/nest.svg)

上图采用五个状态的[目标指数](registry/stateform/engine/fields.ts)，固定了大小和朝向。试着在 Nest 里从记忆（Memory）切到压缩（Compacting），趁轮廓还没变方时切回待机（Idle）。曲线会从当下的弧度接着变圆。**这种连续变化的美，在于起点、终点和中途的每一帧，都能用同一个方程画出来。**

## 十种风格，十条几何规则

下图里，十种风格都在表达「思考」。换一条几何规则，同样的起伏可以变成晶面上的明暗、柱体的高低，或液滴之间忽隐忽现的细颈。

![十种风格在思考状态下的单色对照](docs/assets/styles.png)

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

在[画廊里切到「压缩」](https://stateform.vercel.app/?state=compacting)，可以同时看到 Iris 收小孔径、Nest 收紧层距、Flux 聚拢液滴。把颜色拿掉，向内收拢的动作依然清楚。Stateform 默认继承文字颜色，用 React、TypeScript 和 SVG 绘制，无需额外的动画库。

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
