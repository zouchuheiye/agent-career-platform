# MiroFlow

## 一、项目全景

MiroFlow 是**国产 DeepResearch 替代方案**，核心是一套 Think-Report-Action 三阶段循环架构。相比 GPT-Researcher，它更强调"研究过程中的自我反思与修正"，并且对国内大模型（通义千问、DeepSeek、智谱）做了优化，中文研究体验更好。

> 训练营定位：如果你不想用 OpenAI、想在国内云上跑研究 Agent，MiroFlow 是最顺手的起点。它的循环架构也是 Hour 4「反思循环」的直观范本。

- 仓库：`MiroMindAI/MiroFlow` · ★ 5k+ · Python
- 核心卖点：Think-Report-Action 循环、国产生态适配、长文档研究、可导出研究轨迹

## 二、整体架构

```
        ┌──────────────────────────┐
        │     Orchestrator         │
        └───┬──────────┬───────────┘
            │          │
       ┌────▼───┐  ┌───▼────┐
       │ Think  │  │ Action │
       │ (规划) │  │ (检索) │
       └────┬───┘  └───┬────┘
            │          │
            └────┬─────┘
                 ▼
            ┌─────────┐
            │ Report  │ (阶段性报告)
            └────┬────┘
                 │ 未达标 → 回到 Think
                 ▼ 达标
               final report
```

## 三、目录结构（关键路径）

```
MiroFlow/
├── miroflow/
│   ├── core/
│   │   ├── orchestrator.py   # 主循环控制
│   │   ├── think.py          # 规划模块
│   │   ├── action.py         # 工具调用（搜索/代码）
│   │   └── report.py         # 报告生成
│   ├── llm/                  # 多模型适配
│   └── tools/                # 检索/抓取工具
└── examples/
```

## 四、核心机制

1. **Think**：LLM 判断"当前还缺什么信息"，产出下一步行动计划。
2. **Action**：执行检索/抓取/代码运行等工具，产出原始证据。
3. **Report**：把已有证据汇成阶段性报告，并自评"是否足够回答主问题"。
4. **循环终止**：若自评未达标，回到 Think；达标则输出最终报告。

## 五、关键技术

- **自我反思（Self-Reflection）**：每轮 Report 都带"信息缺口"判断，避免过早收尾。
- **国产生态适配**：默认接入通义/DeepSeek，token 计费与中文 prompt 优化。
- **轨迹导出**：完整保存 Think→Action→Report 链路，便于复盘与教学。

## 六、评测与对比

| 维度 | MiroFlow | GPT-Researcher |
|---|---|---|
| 反思循环 | ✅ 显式 | ❌ 线性 |
| 国产生态 | ✅ 默认 | 需手动配 |
| 成熟度 | 中 | 高 |

**局限**：社区规模小于 GPT-Researcher，第三方工具生态仍在成长。

## 七、交付与编排（训练营 runbook）

1. `pip install miroflow` 或 clone 后装依赖。
2. 配置国内模型 key（通义/DeepSeek）。
3. 跑一个中文行业研究问题，观察 Think-Report-Action 循环日志。
4. 把循环次数上限调小，看"未达标"时报告的差异。

## 八、贯穿认知

> 研究 Agent 不一定线性跑完——**显式反思循环**让它知道"自己还差什么"，这是从"能答"到"答得严谨"的关键一步。

## 九、作业 + 阅读资料

**作业**：用同一个问题分别跑 MiroFlow 与 GPT-Researcher，对比两者报告里"引用密度"与"信息缺口处理"的差异。

- 官方仓库：https://github.com/MiroMindAI/MiroFlow
- 官方文档：仓库 README 与 examples 目录
