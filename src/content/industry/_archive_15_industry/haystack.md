# Haystack (deepset)

## 一、项目全景

Haystack 是**工业级 RAG 框架**，把检索增强生成拆成可组合的 Pipeline：Retriever → Ranker → Reader（或 Generator）。它支持 Elasticsearch/OpenSearch/Weaviate 等主流向量库，强调"生产可用的 RAG"，是企业知识库问答的事实标准之一。

> 训练营定位：Hour 2「RAG 地基」与 Hour 6「评测交付」的权威参考。读懂它的 Pipeline 设计，你就掌握了"检索 + 生成"工程化的骨架。

- 仓库：`deepset-ai/haystack` · ★ 15k+ · Python
- 核心卖点：Pipeline 组件化、多向量库后端、生产级、文档管道

## 二、整体架构

```
   query
     │
     ▼
 ┌──────────┐
 │Retriever │  (dense/sparse/hybrid)
 └────┬─────┘
      │ candidates
      ▼
 ┌──────────┐
 │  Ranker  │  (重排，Cross-Encoder)
 └────┬─────┘
      │ top-k
      ▼
 ┌──────────┐
 │ Generator│  (LLM 基于上下文作答)
 └────┬─────┘
      ▼
    answer + sources
```

## 三、目录结构（关键路径）

```
haystack/
├── haystack/
│   ├── pipelines/     # 管道定义（v2 用 @pipeline）
│   ├── components/    # Retriever/Ranker/Generator 等
│   │   ├── retrievers/
│   │   ├── rankers/
│   │   └── generators/
│   ├── document_stores/  # 向量库适配
│   └── nodes/         # v1 节点式
└── examples/
```

## 四、核心机制

1. **组件化**：每个环节（检索/重排/生成）是独立组件，自由拼装。
2. **混合检索**：dense（向量）+ sparse（BM25）融合，兼顾语义与关键词。
3. **重排（Re-ranking）**：用 Cross-Encoder 对初筛结果精排，提升 top-k 质量。
4. **文档管道**：支持从 PDF/网页批量建索引的 ETL 流程。

## 五、关键技术

- **多 Document Store**：Elasticsearch/OpenSearch/Weaviate/Milvus/PgVector 均可。
- **Hybrid Retrieval**：dense + sparse 加权融合（RRF 等）。
- **Generator 抽象**：接 OpenAI/本地模型/Cohere 等。
- **评测工具**：内置 eval 框架测答案相关性。

## 六、评测与对比

| 维度 | Haystack | LangChain RAG |
|---|---|---|
| 生产级 | ✅ 强 | 中 |
| 组件化 | ✅ 显式 | 链式 |
| 向量库 | 多 | 多 |

**局限**：概念较多，v1→v2 API 有迁移成本。

## 七、交付与编排（训练营 runbook）

1. `pip install haystack-ai`，选一个 document store（如 `InMemoryDocumentStore` 起步）。
2. 写 Pipeline：EmbeddingRetriever + TopPSampler + PromptBuilder + Generator。
3. 灌入你的内部文档，问一个专业问题，看答案带哪些来源。
4. 加 Ranker 组件，对比 top-k 质量变化。

## 八、贯穿认知

> RAG 不是"接个向量库就完事"——**检索质量决定上限，生成只是表达**。Hybrid 检索 + 重排，是把 RAG 从 demo 拉到生产的两条铁律。

## 九、作业 + 阅读资料

**作业**：用 Haystack 把你们公司的某份产品文档做成问答机器人，对比"只用 dense"与"hybrid + ranker"的回答准确率。

- 官方仓库：https://github.com/deepset-ai/haystack
- 官方文档：https://docs.haystack.deepset.ai
