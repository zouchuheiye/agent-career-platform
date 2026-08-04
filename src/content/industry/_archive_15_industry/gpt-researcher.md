# GPT-Researcher

## 一、项目全景

GPT-Researcher 是开源领域最成熟的**自主深度研究 Agent**：给定一个问题（如"2026 年 AI 芯片格局与投资机会"），它会自动把问题拆成多个子问题、并行检索 20+ 来源、交叉验证事实、最后生成带引用的研究报告。它直接对标 OpenAI Deep Research，但完全自托管、可换任意 LLM 与搜索引擎。

> 训练营定位：这是 Hour 3–6「复刻 DeepResearch」最权威的参考实现。读懂它的 `research_report` 流程，你就读懂了"研究 Agent"的骨架。

- 仓库：`assafelovic/gpt-researcher` · ★ 18k+ · Python + TypeScript
- 核心卖点：并行子问题检索、自动去重与置信度加权、Markdown/PDF 报告导出、支持本地 LLM（Ollama）与多种搜索（Tavily/DuckDuckGo/SerpAPI）

## 二、整体架构

```
                 ┌─────────────┐
  user query ──▶ │   Agent     │ (langgraph StateGraph)
                 └──────┬──────┘
        ┌──────────────┼───────────────┐
        ▼              ▼               ▼
  ┌──────────┐  ┌────────────┐  ┌──────────────┐
  │  Planner │  │  Research  │  │  Writer      │
  │ (子问题) │  │ (并行检索) │  │ (报告生成)   │
  └────┬─────┘  └─────┬──────┘  └──────┬───────┘
       │              │                │
       ▼              ▼                ▼
  subtopics     web sources      research_report
```

- **Planner**：LLM 把主问题拆成 3–8 个子问题（subqueries）。
- **Research**：每个子问题并行跑 `ResearchAgent`，调搜索 API + 抓取网页 + 摘要。
- **Writer**：汇总所有 notes，用 `research_report` prompt 生成结构化报告。

## 三、目录结构（关键路径）

```
gpt-researcher/
├── gpt_researcher/
│   ├── agent/                # 顶层编排
│   │   ├── gpt_researcher.py # 主循环：plan→research→write
│   │   └── actions/          # 具体动作（搜索/抓取/向量）
│   │       ├── web_search.py
│   │       ├── web_scrape.py
│   │       └── vector_store.py
│   ├── llm/provider.py       # 统一 LLM 接口（OpenAI/Ollama/...)
│   ├── memory/               # 短期上下文 + 去重
│   └── prompts/              # 所有 prompt 模板（英文）
└── frontend/                 # Next.js 可视化界面
```

## 四、核心机制

1. **子问题拆解（Plan）**：用 `planner` prompt，让 LLM 输出 JSON 列表的子问题，覆盖主问题的不同角度。
2. **并行检索（Research）**：`asyncio.gather` 并发执行每个子问题的搜索 → 抓取 → 摘要（每条 source 产出 1 段 note）。
3. **去重与过滤**：对已抓内容做语义去重，过滤低质量页面。
4. **报告生成（Write）**：把所有 notes 拼进 `research_report` prompt，要求"基于证据、标注来源、给出不确定项"。

## 五、关键技术

- **LangGraph StateGraph**：用状态机显式编排 plan/research/write，支持中途 human-in-the-loop。
- **Asyncio 并发**：子问题检索天然独立，gather 并发把耗时从 N×T 降到 ~T。
- **Source 置信度**：每条来源带 URL + 摘要，写入报告时以引用形式呈现，降低幻觉。
- **可插拔检索**：Tavily（推荐）、DuckDuckGo、SerpAPI、Bing；也可接本地向量库做二次检索。

## 六、评测与对比

| 维度 | GPT-Researcher | 纯 LLM 直答 | Perplexity |
|---|---|---|---|
| 来源可追溯 | ✅ 每句带引用 | ❌ | ✅ |
| 长报告能力 | ✅ 多页 | ❌ |  partial |
| 自托管 | ✅ | ✅ | ❌ |
| 子问题并行 | ✅ | ❌ | 内部未知 |

**局限**：检索质量强依赖搜索 API；报告长度受 token 限制需分段；对超实时数据有延迟。

## 七、交付与编排（训练营 runbook）

1. `pip install gpt-researcher`，设 `OPENAI_API_KEY` + `TAVILY_API_KEY`。
2. 跑 `examples/single_query.py`，传入你的行业问题（如"教育科技出海机会"）。
3. 读生成的 `research_report`，对照 `prompts/` 看它如何约束"引用 + 不确定项"。
4. 把检索换成你公司的内部知识库（写一个新 `action`），做成"内部研究助手"。

## 八、贯穿认知

> 研究 Agent 的本质 = **检索广度（子问题）× 检索深度（多源）× 聚合可信度（引用）**。Prompt 决定了"像不像人写的研究"，而工程决定了"快不快、准不准"。

## 九、作业 + 阅读资料

**作业**：把 `ResearchAgent` 的摘要 prompt 改成中文，并用你的行业问题跑一遍，对比中英文报告质量差异。

- 官方仓库：https://github.com/assafelovic/gpt-researcher
- 官方文档：https://docs.gptresearcher.com
- 推荐博客：作者关于 "How we built an autonomous research agent" 的 dev.to 系列
