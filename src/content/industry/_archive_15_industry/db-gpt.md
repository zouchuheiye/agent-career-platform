# DB-GPT

## 一、项目全景

DB-GPT 是面向**数据与金融场景的 Agent 开发框架**，核心能力是自然语言转 SQL（Text-to-SQL）、数据库交互、数据可视化与研报分析。它内置 AWEL（Agentic Workflow Expression Language）来编排复杂数据工作流，是"让非技术人员用自然语言查数据"的国产代表。

> 训练营定位：想看"Agent + 数据库 + 行业（金融）"如何结合，DB-GPT 是最完整的开源范本。它的 Text-to-SQL 与 AWEL 也呼应 Hour 2（RAG）与 Hour 5（多 Agent 编排）。

- 仓库：`eosphoros-ai/DB-GPT` · ★ 8k+ · Python
- 核心卖点：Text-to-SQL、多数据源、AWEL 编排、金融研报、可视化

## 二、整体架构

```
   NL query
     │
     ▼
 ┌──────────────┐
 │  AWEL Flow   │  (工作流编排)
 └──────┬───────┘
        │
   ┌────▼─────┐
   │ Text2SQL │  (NL → SQL)
   └────┬─────┘
        │ SQL
        ▼
 ┌──────────────┐
 │ DataSource   │  (MySQL/PG/... + 向量库)
 └──────┬───────┘
        │ result
        ▼
 ┌──────────────┐
 │  Viz / Report│  (图表/研报生成)
 └──────────────┘
```

## 三、目录结构（关键路径）

```
DB-GPT/
├── dbgpt/
│   ├── agent/         # Agent 与规划
│   ├── awel/          # 工作流 DSL 与算子
│   ├── app/           # Web 服务与界面
│   ├── datasource/    # 多数据源适配
│   └── model/         # 模型适配
└── examples/
```

## 四、核心机制

1. **Text-to-SQL**：把自然语言问题转成可执行的 SQL，再查库取数。
2. **AWEL 编排**：用 DAG 描述"取数 → 清洗 → 分析 → 可视化"多步流程。
3. **多数据源**：关系库 + 向量库统一接入，支持私有部署。
4. **研报生成**：基于取数结果，LLM 生成结构化分析报告。

## 五、关键技术

- **Text2SQL + 自检**：生成 SQL 后校验/解释，降低错误执行风险。
- **AWEL DSL**：把 Agent 流程声明式编排，便于复用与可视化。
- **RAG for DB**：用向量库存表结构/业务术语，提升 SQL 准确率。
- **国产化**：适配国内模型与私有云。

## 六、评测与对比

| 维度 | DB-GPT | Vanna |
|---|---|---|
| 定位 | 全栈框架 | 轻量 Text2SQL |
| 编排 | ✅ AWEL | ❌ |
| 金融场景 | ✅ 强 | 通用 |

**局限**：全栈较重，轻量场景显冗余；部署依赖多。

## 七、交付与编排（训练营 runbook）

1. `pip install dbgpt` 或用 docker 镜像启动。
2. 接一个示例数据库，用自然语言问"上月销售额 Top 5 地区"。
3. 打开 AWEL 编辑器，看 Text2SQL 工作流节点。
4. （进阶）把公司内部 MySQL 接进来，做成"自然语言 BI"。

## 八、贯穿认知

> "用自然语言查数据"的难点不在 LLM，而在**把业务语义（表/字段/指标）喂给模型**——RAG + 元数据，是 Text-to-SQL 准确率的分水岭。

## 九、作业 + 阅读资料

**作业**：用 DB-GPT 连接一个你熟悉的数据库，写 5 个自然语言问题，统计 SQL 一次生成正确的比例，并分析失败原因。

- 官方仓库：https://github.com/eosphoros-ai/DB-GPT
- 官方文档：https://docs.dbgpt.site
