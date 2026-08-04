# 项目审计报告 · agent-career-platform

- 审计日期：2026-08-03
- 审计对象：7 小时 Agent 开发训练营（React + Vite + TypeScript 站点，含 7 小时主线 + 1 技能专题）
- 审计方法：构建验证（vite build）+ 资产比对（引用 vs 文件集合）+ 全量代码走查（子代理审计 + 关键发现人工复核）
- 综合评级：**B+ / 78 分** · 结论：**可上线**，工程健康与可访问性有可量化技术债，建议上线前清 3 项 P0

## 评分卡

| 维度 | 得分 | 权重 | 加权 | 评级 |
|------|------|------|------|------|
| 内容连贯性与主线一致性 | 9.0 | 25% | 2.25 | 优秀 |
| 教学设计与学习曲线 | 8.0 | 20% | 1.60 | 良好 |
| 完整性与可用性 | 8.0 | 20% | 1.60 | 良好 |
| UI/UX 与设计系统 | 8.0 | 15% | 1.20 | 良好 |
| 工程健康（构建/类型） | 6.0 | 10% | 0.60 | 及格 |
| 可维护性 / 代码规范 | 5.5 | 10% | 0.55 | 偏弱 |
| **综合** | | **100%** | **7.80** | **B+ / 78** |

## 各维度详评（含已核实证据）

### 1. 内容连贯性与主线一致性 · 9/10
- 证据：残留「房企」仅存在于 H1 练手玩具（day1.md:194/210、day2.md:7、BootcampApp.tsx:102），属刻意衔接设计；H2 已改为 DeepResearch 检索基座，H3 开头衔接句已指向 H2 检索基座；模型口径统一 `deepseek-chat`；核心口号统一为「组件化是核心，工作流是灵魂」。
- 扣分：导航标签 `HOUR 0X / 08` 与 Hero「七小时」存在口径张力——Day 8 为独立专题且 `TOTAL = CURRICULUM.length = 8`，导致章节计数显示到 08 而正文说七小时。

### 2. 教学设计与学习曲线 · 8/10
- 证据：7 小时难度递进清晰，每节含学习目标 / 动手依赖 / 课后作业；Day 8 给出三种可选产出；H1→H2→H3 桥接句明确。
- 扣分：H2 重依赖（LlamaParse key + Milvus + BGE）缺本地轻量兜底；部分作业环境门槛偏高，未明确「最低可运行阈值」。

### 3. 完整性与可用性 · 8/10
- 证据：public/ 共 30 个资源（28 svg + 2 md），与文案引用集合一一对应，**0 缺失、0 孤儿**；项目工坊后端缺失时优雅降级到 `localAudit`（BootcampApp.tsx:147），不报错；简历工坊支持可编辑草稿 + 项目勾选 + 复制/下载 .md。
- 扣分：`ProjectWorkshopLegacy` 死组件（178–211，含「即将接入」徽章，从未被引用）；`DayWorkspace` 的 else 分支（236–249）永不执行且含无 onClick 的死按钮「阅读 →」（245）；`api.ts:14` `download()` 死导出。

### 4. UI/UX 与设计系统 · 8/10
- 证据：蓝紫设计系统落地；`:focus-visible` 焦点环、reduced-motion 关闭动效、移动端导航保留（不再 `display:none`）、触控目标 ≥44px。
- 扣分：目录 `DayContent` 用 `<a onClick>`（314/316）无 href，键盘不可达；项目工坊 5 个 input 缺 `htmlFor/id`（171，而简历工坊 424+ 已规范）；`nav-avatar` 用 `<span onClick>`（87）非语义；深色区块文字对比度（muted `#64748b`）需针对实际背景复核 WCAG AA。

### 5. 工程健康 · 6/10
- 证据：`vite build` 干净（275 模块，约 4s），运行无报错。
- 扣分：`tsc --noEmit` 报错两处——`react-dom/client` 类型缺失、`theme.css` 副作用导入无声明，使 `tsconfig` 的 `strict:true` 形同虚设；依赖（react/react-dom/vite/typescript/plugin-react）全部 `latest` 未锁版本，上游 major 升级会静默破坏构建；`vite.config.ts` 为死文件（脚本强制 `--config vite.config.mjs`）；`vite.config.mjs:6` `cacheDir` 硬编码 `C:/tmp/...`。

### 6. 可维护性 / 代码规范 · 5.5/10
- 证据：组件拆分合理、状态边界清晰。
- 扣分：约 60 行死 CSS（无 TSX 引用，含 `.toc-l2` 无对应 `.toc-l1`）；断点不统一（560/760/900/980 四套）；重复内联 `style={{}}` 约 8 处；`any` 类型逃逸（145/161、props `any`）；`ProjectWorkshop` 的 `useEffect(..., [])`（150）缺 `project` 依赖，StrictMode 下重复 POST；`WorkshopAudit.checks` 声明后从未渲染。

## 亮点
- 主线叙事经过多轮打磨，H1 练手 → H2 检索基座 → H3–H7 复刻 DeepResearch 连贯性强。
- 资产零破图、零孤儿，28 张 SVG 配图质量高。
- 设计系统统一，可访问性基础（焦点、动效降级、触控）已到位。
- 项目工坊后端缺失时优雅降级，不抛错、不白屏。

## Top 整改项（按优先级 + 估算工时）

**P0 · 上线前建议修**
1. 加类型检查闸门：补 `@types/react-dom` + `src/vite-env.d.ts`（`/// <reference types="vite/client" />`），消除 `tsc` 报错并真正启用 `strict`。· 0.5h
2. 修 icon 键错配：`curriculum.ts:29` `icon:'agent'` 无对应键，当前静默回退 `requirements`；改为 `'requirements'` 或新增 agent 图标。· 5min
3. 导航计数口径：Day1–7 显示「第 X / 7 小时」，Day 8 单独标「专题」，消除 `08/08` 与「七小时」张力。· 0.5h

**P1 · 质量债清理**
4. 删死代码：`ProjectWorkshopLegacy`、DayWorkspace else 死分支 + 死按钮、api.download。· 0.5h
5. a11y：TOC `<a onClick>`→`<button>`；项目工坊 input 加 htmlFor/id；`nav-avatar` 加 `role`/`tabIndex`。· 1h
6. 依赖锁 caret 版本；删除死 `vite.config.ts`；`cacheDir` 改为相对路径或加入忽略。· 0.5h

**P2 · 体验打磨**
7. H2 加轻量 RAG 替代方案；逐节核对作业环境清单与「最低可运行阈值」。· 2h
8. 清理死 CSS、统一断点、内联样式入 `theme.css`。· 1h

## 结论
项目已达**可上线**水准：内容主线、教学设计、资产完整度、UI 设计均属良好以上；工程健康与可维护性为「技术债」性质，不影响学员直接体验，但建议上线前清除 P0 三项（合计约 1.5h）。
