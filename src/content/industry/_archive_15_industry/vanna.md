# Vanna

## 一、项目全景

Vanna 是**零样本 Text-to-SQL Agent**：根据你数据库的 schema 自动训练一个 RAG 检索模型，之后用自然语言提问就能生成 SQL、执行并出图表。它支持 Postgres/MySQL/BigQuery 等主流数据库，是把"自然语言 BI"落到中小企业的最轻方案。

> 训练营定位：想看"Text-to-SQL 的最小可用实现"，Vanna 比 DB-GPT 轻得多。它也是 Hour 2（RAG 存 schema/示例）最直观的应用案例。

- 仓库：`Vanna-AI/vanna` · ★ 11k+ · Python
- 核心卖点：零样本、自学习、可视化、多数据库支持

## 二、整体架构

```
   question (NL)
        │
        ▼
   ┌─────────────┐
   │  Retrieval  │  (RAG: 相似 SQL/表结构/文档)
   └──────┬──────┘
          │ context
          ▼
   ┌─────────────┐
   │  Generator  │  (LLM → SQL)
   └──────┬──────┘
          │ SQL
          ▼
   ┌─────────────┐
   │ Executor    │  (查库 → 结果 → 图表)
   └─────────────┘
```

## 三、目录结构（关键路径）

```
vanna/
├── vanna/
│   ├── base.py        # VannaBase 抽象
│   ├── remote.py      # 远程训练/推理
│   └── vectorstore/   # 向量库（Chroma 等）
└── examples/          # 各数据库接入示例
```

## 四、核心机制

1. **训练（RAG 索引）**：把 DDL、文档、历史 SQL 案例存进向量库，作为生成时的参考。
2. **检索增强生成**：提问时先检索相似 schema/SQL，再让 LLM 产出目标 SQL。
3. **自学习**：执行成功/用户纠正的 SQL 自动回流训练库，越用越准。
4. **可视化**：结果直接渲染图表，降低使用门槛。

## 五、关键技术

- **Schema-aware RAG**：用 DDL + 示例 SQL 约束生成，准确率显著高于裸 LLM。
- **多向量库后端**：Chroma/Qdrant/PGVector 可换。
- **自反馈循环**：成功案例进索引，形成飞轮。
- **轻量**：核心逻辑几百行，易读易改。

## 六、评测与对比

| 维度 | Vanna | DB-GPT |
|---|---|---|
| 重量 | 轻 | 重 |
| 核心 | Text2SQL | 全栈框架 |
| 自学习 | ✅ | partial |

**局限**：复杂多表 join 仍易错；依赖高质量训练样本。

## 七、交付与编排（训练营 runbook）

1. `pip install vanna`，连一个示例库（如 DuckDB 自带数据）。
2. `vn.train()` 喂 DDL + 几条示例 SQL。
3. `vn.ask("哪个地区利润最高？")` 看生成 SQL 与图表。
4. 接你公司数据库，沉淀业务 SQL 案例提升准确率。

## 八、贯穿认知

> Text-to-SQL 的准确率 = **schema 可见性 × 示例质量**。Vanna 用 RAG 把"表结构 + 历史写法"喂给模型，是用最少工程量撬动最大准确率的典型。

## 九、作业 + 阅读资料

**作业**：用 Vanna 连接一个你常用的数据库，先喂 10 条示例 SQL，再用 5 个新问题测试准确率提升曲线。

- 官方仓库：https://github.com/Vanna-AI/vanna
- 官方文档：https://vanna.ai/docs
