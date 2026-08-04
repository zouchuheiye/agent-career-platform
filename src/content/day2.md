# 第 2 小时 · DeepResearch 的检索与知识库基座：从 RAG 到 Agent 工作流

> **第 2 小时 · 实操** ｜ 把第 1 小时那句"一句话生成 agent"升级成真东西——先造 DeepResearch 的两块地基（本地知识库 + 联网检索），再用工作流把它们拼成会思考的研究 Agent

> **本节动手依赖**：`pip install pymilvus llama-index llama-cloud-services openai numpy`；联网检索模块用 `websearch` 包（可用你自己的搜索 API 替代）；Milvus 也可先用本地 `milvus.db` 起。

上一小时我们一键生成了一个 agent（DeepResearch 多智能体深度调研系统的一句话雏形），但它只是**雏形**——单 Agent、一个写死的 RAG 调用、无记忆、无反思。生成的 agent 大多数时候都不如意，长这样：

![生成的 agent 示例](/day2-agent-example.svg)

这一小时，我们**扔掉玩具，正式进入训练营旗舰案例 DeepResearch**（一套真实的多智能体深度调研系统）：先造它的**第一块地基——检索与知识库基座**，再用工作流把它拼成会思考的 Agent。后面 Hour 3–6 会在这块基座上继续复刻工具调用、LangGraph、长期记忆与评测交付。

> **关于本资料**：本小时改编自一份 RAG 实战讲课记录（原场景为新能源车企销售培训 / 企业知识库问答），现以 **DeepResearch 的「检索与知识库基座」为真实样板**，把示例领域换成「行业研究 / 研报检索」——这正是 DeepResearch 做深度调研前的第一步：先有一座可检索、可溯源的知识库。代码里的 API Key 为示例，**请替换为你自己的密钥**再运行。

在写第一行代码之前，请把这句话刻进脑子里，它贯穿你整个 agent 开发生涯——

> **组件化是核心，工作流是灵魂。**

什么意思？慢慢品，等你看完这一小时，自然就懂了。

---

## 一、我们要做个什么样的 Agent（先讲场景，再写代码）

假设现在你是 DeepResearch 团队的核心工程师，要给深度调研系统造一个"资料基座"。产品经理想得很简单："用户丢一个研究选题进来，系统怎么在几分钟内吃透资料、查到最新数据、还能给出**有出处、能溯源**的研究结论？"

你作为算法负责人，结合大模型知识和行业研究的 know-how，把需求拆成三层：

1. **基础需求①：本地知识库问答**。每做一行研究，都有标准化的研报、财报、产品文档、行业白皮书，存在本地知识库里、可实时更新。研究 Agent 能基于它快速查"某公司的毛利率""某技术的原理"，还能组织成带引用的研究结论。
   - 这不就是上一节讲的 **RAG** 吗？
2. **基础需求②：联网检索**。世界瞬息万变，别家也在发新研报。你向用户输出结论时，用户不会只看你一家。所以要结合大模型 + 联网检索，实时拿到最新行情、政策和竞品动态，整合对比，告诉用户"为什么该信这个结论"。
3. **进阶需求：研究 Agent**。把 top  researchers 的行业 know-how 装进大模型——拆解研究问题 → 查本地 → 查网络 → 整合输出 → 反思怎么讲更有说服力。

> 做所有大模型应用，本质就一件事：**把行业研究的 know-how 整合进大模型**。以前只能存"信息"（知识库），现在用 agent 能存"整套工作流"了。

对照 Hour 1 的三大核心，这一小时你做的每一个零件都能对上号：

| Hour 1 核心 | 在第 2 小时的落点 |
|---|---|
| 规划（Plan） | 用户问题 → "先查知识库，没有再查网络"的判断策略 |
| 工具（Tools） | `rag()` 知识库检索 + `web_search_answer()` 网络检索，两个真实工具 |
| 记忆（Memory） | Milvus 里的行业资料就是长期记忆；本轮对话上下文是短期记忆 |

> 这一小时的检索基座，就是 **Hour 3 复刻 DeepResearch 的第一块**：H3 会在它之上加「工具调用」（搜索 / 代码 / Text-to-SQL），H4 用 LangGraph 把规划 / 工具 / 记忆 / 反思串成工作流。你现在造的 `rag()`，将来就是 DeepResearch 里 DeepScout / DataAnalyst 的"本地记忆"。

---

## 二、组件一：本地知识库问答（Milvus + BGE 做 RAG）

先造第一个零件。

以前我们做 RAG，要么用 LlamaIndex 搭个 Demo，要么用 RAGFlow 搭工业化系统。今天我们从底层手撸——工业场景一般用 **Milvus** 当向量库，用 **BGE** 当本地 embedding 模型。

> 为什么不用 OpenAI 的 embedding？因为真实项目里，你可能需要对 embedding 模型**做微调**；线上 API 的方式你改不了。用本地 BGE，模型在你手里。

### 2.1 文档解析

把行业研报 / 财报（PDF / Word）解析成纯文本。下面用 LlamaParse 做云端解析，支持中文：

```python
from llama_index.core import VectorStoreIndex, SimpleDirectoryReader
import nest_asyncio

nest_asyncio.apply()

from llama_cloud_services import LlamaParse

parser = LlamaParse(
    api_key="llx-iToN6EalVjBF4AQu2NQll5yhRLiY1NPn7PzxqV0a1m4mZcfY",  # can also be set in your env as LLAMA_CLOUD_API_KEY
    result_type="markdown",
    num_workers=3,
    verbose=True,
    language="ch_sim",
)

file_extractor = {".pdf": parser}
documents_cloud = SimpleDirectoryReader(
    "./data", file_extractor=file_extractor
).load_data()
```

把你的行业研报 / 财报放进 `./data` 即可。`documents_cloud` 就是解析后的文档列表。

### 2.2 切块

向量检索不是整篇存，而是切成小段（chunk）。切块策略要保证表格、上下文标题的完整性，且别超过最大 chunk size：

```python
def chunk_text(text, max_chunk_size=300):
    """
    将文本切分成固定大小的块，保持段落和表格的完整性。
    """
    lines = text.split('\n')
    chunks = []
    current_chunk = []
    current_size = 0
    in_table = False
    table_content = []

    for line in lines:
        if '|' in line and not in_table:
            in_table = True
            if current_chunk:
                chunks.append('\n'.join(current_chunk))
                current_chunk = []
                current_size = 0
            table_content.append(line)
        elif in_table:
            table_content.append(line)
            if not line.strip():
                in_table = False
                chunks.append('\n'.join(table_content))
                table_content = []
        else:
            line_length = len(line)
            if current_size + line_length > max_chunk_size and current_chunk:
                chunks.append('\n'.join(current_chunk))
                current_chunk = []
                current_size = 0
            current_chunk.append(line)
            current_size += line_length
            if not line.strip() and current_size > max_chunk_size // 2:
                chunks.append('\n'.join(current_chunk))
                current_chunk = []
                current_size = 0

    if in_table and table_content:
        chunks.append('\n'.join(table_content))
    if current_chunk:
        chunks.append('\n'.join(current_chunk))
    return chunks
```

```python
all_doc = ''
for doc in documents_cloud:
    all_doc += doc.text

chunks = chunk_text(all_doc, max_chunk_size=300)
len(chunks)
```

### 2.3 插入 Milvus 向量库

Milvus 官方文档：https://milvus.io/docs/zh

```bash
python -m pip install -U pymilvus
python -m pip install "pymilvus[model]"
```

BGE-M3 同时产出"密集向量"（语义）和"稀疏向量"（关键词），一个 Collection 就能存两种，检索更准：

```python
from huggingface_hub import snapshot_download
snapshot_download("BAAI/bge-m3", local_dir="your_path", local_dir_use_symlinks=False)
```

```python
from milvus_model.hybrid import BGEM3EmbeddingFunction
ef = BGEM3EmbeddingFunction(model_name_or_path="your_path", use_fp16=False, device="cpu")
dense_dim = ef.dim["dense"]
chunks_embeddings = ef(chunks)
```

```python
from pymilvus import (
    connections, FieldSchema, CollectionSchema, DataType, Collection,
)
connections.connect(uri="./milvus.db")

fields = [
    FieldSchema(name="pk", dtype=DataType.VARCHAR, is_primary=True, auto_id=True, max_length=100),
    FieldSchema(name="text", dtype=DataType.VARCHAR, max_length=512),
    FieldSchema(name="sparse_vector", dtype=DataType.SPARSE_FLOAT_VECTOR),
    FieldSchema(name="dense_vector", dtype=DataType.FLOAT_VECTOR, dim=dense_dim),
]
schema = CollectionSchema(fields)
col_name = "hybrid_demo"
if utility.has_collection(col_name):
    Collection(col_name).drop()
col = Collection(col_name, schema, consistency_level="Strong")

col.create_index("sparse_vector", {"index_type": "SPARSE_INVERTED_INDEX", "metric_type": "IP"})
col.create_index("dense_vector", {"index_type": "AUTOINDEX", "metric_type": "IP"})
col.load()
```

```python
for i in range(0, len(chunks), 50):
    batched_entities = [
        chunks[i : i + 50],
        chunks_embeddings["sparse"][i : i + 50],
        chunks_embeddings["dense"][i : i + 50],
    ]
    col.insert(batched_entities)
print("Number of entities inserted:", col.num_entities)
```

### 2.4 混合检索

单独用语义搜索，遇到"毛利率""市场份额"这种关键词容易偏；单独用关键词，又不懂语义。把两者加权融合才准：

```python
from pymilvus import AnnSearchRequest, WeightedRanker

def dense_search(col, query_dense_embedding, limit=10):
    return [hit.get("text") for hit in col.search(
        [query_dense_embedding], "dense_vector",
        {"metric_type": "IP", "params": {}}, limit=limit, output_fields=["text"])[0]]

def sparse_search(col, query_sparse_embedding, limit=10):
    return [hit.get("text") for hit in col.search(
        [query_sparse_embedding], "sparse_vector",
        {"metric_type": "IP", "params": {}}, limit=limit, output_fields=["text"])[0]]

def hybrid_search(col, query_dense_embedding, query_sparse_embedding,
                  sparse_weight=1.0, dense_weight=1.0, limit=10):
    dense_req = AnnSearchRequest([query_dense_embedding], "dense_vector", {"metric_type": "IP", "params": {}}, limit=limit)
    sparse_req = AnnSearchRequest([query_sparse_embedding], "sparse_vector", {"metric_type": "IP", "params": {}}, limit=limit)
    res = col.hybrid_search([sparse_req, dense_req], WeightedRanker(sparse_weight, dense_weight), limit=limit, output_fields=["text"])
    return [hit.get("text") for hit in res[0]]
```

> 混合检索的权重就在 `sparse_weight` 和 `dense_weight` 这两个参数里——稀疏得分 ×0.7 加上稠密得分 ×1.0，就是最终排序分。这是工程里调检索质量的第一个旋钮。

试一条行业研究问题：

```python
query = '某电动车企业最近一年的交付量与市场份额'
query_embeddings = ef([query])
hybrid_results = hybrid_search(
    col, query_embeddings["dense"][0], query_embeddings["sparse"]._getrow(0),
    sparse_weight=0.7, dense_weight=1.0,
)
print(hybrid_results[:3])
```

### 2.5 带引用的回答 + 2.6 封装成 rag()

检索到片段，拼进 prompt，要求模型**基于片段作答并标注来源**——这正是 RAG "答有所据"的关键。然后把"检索 + 生成"封成一个函数，后面组装 Agent 时直接当工具调：

```python
def format_list_with_markers(input_list):
    return "".join(f"[{i}] {item}\n" for i, item in enumerate(input_list, 1))


def retrieval(query):
    query_embeddings = ef([query])
    return hybrid_search(
        col, query_embeddings["dense"][0], query_embeddings["sparse"]._getrow(0),
        sparse_weight=0.7, dense_weight=1.0,
    )


def rag(query):
    formatted_references = format_list_with_markers(retrieval(query))
    prompt = f"""
    你是一个智能助手，负责根据用户的问题和提供的参考内容生成回答。请严格按照以下要求：
    1. 回答必须基于提供的参考内容。
    2. 每一块内容都必须标注引用来源，格式为：[引用编号]，如 [1] 表示引用自第1条参考内容。
    3. 如果没有参考内容请明确说明；若无相关知识，根据你的知识回答。

    参考内容：
    {formatted_references}

    用户问题：{query}
    """
    client = OpenAI(api_key='sk-xxxx', base_url="https://api.deepseek.com/v1")  # 换成你的 DeepSeek Key（Hour 1 配过）
    completion = client.chat.completions.create(model="deepseek-chat", messages=[{"role": "user", "content": prompt}])
    return formatted_references, completion.choices[0].message.content
```

```python
reference, result = rag('介绍一下这家公司的主力产品与技术路线')
print(result)
```

第一个零件完工。它现在能基于你的行业资料，给出**带出处**的回答——这正是 DeepResearch 里"可溯源"的底色。

---

## 三、组件二：联网检索模块

光有本地知识库不够——你家的研报在更新，别家也在发，政策更是一周一个样。所以造第二个零件：联网检索。

```bash
pip install numpy==1.26.4
```

```python
from websearch.src.retrieval import web_retrieval

web_query = "某新能源车企最近一年的交付量与最新车型"
new_web_result = web_retrieval(web_query)
print(new_web_result)
```

封装成 `web_search_answer()`，并把角色写死为**行业深度调研助手**：

```python
def web_search_answer(query):
    web_reference = web_retrieval(query)
    prompt = f"""
    Web 搜索结果：
    {web_reference}

    指令：你是一个行业深度调研助手。使用提供的网络搜索结果，对给定的查询写一个全面详细的回复，用于支撑一份研究结论。
    确保在引用后使用 [number] 标记引用。回答末尾列出带索引的参考文献（网址 + 引用句子）。

    查询：{query}

    请过滤掉检索结果中不相关的部分；若无相关部分，按你自己的知识回答。
    """
    client = OpenAI(api_key='sk-xxxx', base_url="https://api.deepseek.com/v1")  # 换成你的 DeepSeek Key
    completion = client.chat.completions.create(model="deepseek-chat", messages=[{"role": "user", "content": prompt}])
    return completion.choices[0].message.content
```

```python
print(web_search_answer("介绍一下这家公司最新的行业政策与竞品动态"))
```

> 现在你左手有本地知识库（知己，懂自家资料），右手有联网检索（知彼，懂行业和竞品）。把这两样整合起来，向用户输出研究结论——这不就是 DeepResearch 干的事吗？

---

## 四、工作流是灵魂：把零件拼成 Agent

两个零件造好了，但"零件"不等于"Agent"。**组件化是核心，工作流是灵魂**——灵魂在这一步。

一个研究助手怎么工作？他不是一问一答，而是：先**分析**研究问题（投资人关注财务、产品经关注技术路线、政策研究者关注监管）→ 拆成子问题 → 从本地查行业资料、从网络查最新动态 → 整合结论输出 → 看反馈再**反思**怎么讲更有说服力。

我们把这套流程沉淀成 Agent 的工作流，核心四个模块：**Plan（规划）→ Action（行动）→ Memory（记忆）→ Answer（回答）**，再加一个 **Reflection（反思）** 让它能自我迭代。

### 4.1 Plan：让模型自己选工具

用户问"公司 A 比公司 B，我为什么该研究这家？"——模型要先**规划**：我得先查本地知识库看 A 的财务参数，再去网上搜 B 的最新动态，做对比。

这一步本质就是 **function calling**：你告诉模型有两个工具（本地检索 / 网络检索），以及各自的选用规则，让它输出"调哪个工具 + 传什么参数"的结构化结果。国内很多模型 function calling 不稳，所以更底层的做法是直接写一个 plan 函数，定义好输入输出格式，对坏情况做兜底。

> 小技巧：给 plan 加 few-shot 示例。比如"问财务数据 → 本地检索""问市场对比 → 本地+网络都搜""用户说'你好' → 不检索，直接答"。这其实就是一个 **query router**。

### 4.2 Action + Memory：执行并把结果存进记忆

按规划逐个执行，每次检索回来的结果都写进**记忆模块**，更新上下文。短期记忆就是这一轮的对话上下文；长期记忆就是已经沉淀进 Milvus 的行业资料。

真实工程里，记忆过长时会做"总结压缩"（MapReduce 式刷新），只保留相关部分——这正是 Hour 1 说"记忆贯穿全程"的工业版样子。

### 4.3 Answer + 模型选择：谁该干哪件事

把记忆里的信息整理好，传给大模型输出。这里有个实战经验：**不同模块用不同模型**。

- **执行 / 规划模块**：用输出稳定、速度快的模型（如千问 plus），但要对它偶尔"前言不搭后语"的 JSON 做清洗提取。
- **最终输出**：用 DeepSeek R1 这类擅长"研究话术 / 报告组织"的模型做结论组织。
- **但 agent 中间的规划/工具调用，别用 DeepSeek R1**——它太"有个性"、格式难控、还慢，不适合当执行引擎。

> 作为大模型开发，核心不是"调 API"，而是**清楚每个模型的优势和劣势，知道在不同模块怎么调用它们**。

### 4.4 最小串联示例

把两个零件 + 工作流拼成一个能跑的研究助手：

```python
def research_assistant(user_question):
    # 先查本地知识库
    ref, ans = rag(user_question)
    if "未找到" in ans or "没有明确" in ans:
        # 知识库没有，转网络检索
        ans = web_search_answer(user_question)
    return ans

print(research_assistant("这家公司支持组合贷吗？首付比例多少？"))
```

> 说明：上面这行只是演示"本地优先、网络兜底"的路由逻辑，真实研究问题请换成你自己的行业选题。

### 4.5 Reflection：让 Agent 自己当裁判

单条线执行，少了"优化"这一步。加上反思模块，让大模型当自己的 reviewer：生成完一轮，它自己评估"答得够不够好？要不要从财务维度、从技术维度再补点信息？"——不通过就重新 plan、再搜、再答，形成循环。

> 这就像你写完研报，leader 要 review、提意见、返工。加了反思的 Agent，回答会明显更全、更扎实。对比一下：同样问"A 公司 vs B 公司"，直接联网给的是泛泛而谈；而带本地检索 + 反思的系统，能给出"能量密度提升 X%、全系覆盖率 Y%"这种**有数字化支撑**的对比——研究现场才有说服力。

---

## 五、课后作业

这一小时的作业，目标是让你**亲手把 DeepResearch 的检索基座跑通，并理解工作流**。按顺序做：

**作业 1（必做）· 跑通 RAG 零件**
把某个真实或虚构行业的资料（研报、财报、产品文档，1~2 个 PDF / txt）整理好放进 `./data`；按第二节完成解析 → 切块 → 入库 → 混合检索 → 带引用回答，确认它能答出你的行业问题。
*提交：一张运行截图 + 一条你问的行业问题及回答。*

**作业 2（必做）· 接上联网检索**
按第三节实现 `web_search_answer()`，让助手能查最新行情 / 政策，并标注网络引用。
*提交：一个"政策 / 动态类"问题的回答截图。*

**作业 3（选做）· 写一段 Agent 工作流提示词**
不写代码，只用提示词，设计一个"研究助手 Agent"的规划 + 反思流程：让模型先拆解用户问题、决定查本地还是查网络、最后反思"我还能从哪个角度讲得更好"。把这段提示词贴进任意 Code 跑一遍，看它是否真的分步思考了。
*提交：你的提示词 + 一次运行记录。*

**作业 4（进阶）· 场景迁移**
把同一套框架换成你自己的研究方向（电动车行业 / 竞品调研 / 学术文献 / 你的练习项目……），体会"换数据就是换 Agent"。这是面试拉开差距的关键——别只做一个和别人一样的金融问答。
*提交：你选的方向 + 资料清单 + 跑通截图。*

提示：没有真实 PDF 也能先跑（写 `data/行业资料.txt` 即可）；BGE-M3 首次会从 HuggingFace 下载，注意网络；密钥务必换成你自己的，别提交到仓库。

---

> 作者感悟（续）：Hour 1 说 Agent 是"流水线 2.0"——写死的每一步被换成"模型自己决定下一步"。这一小时我们又往前走一步：连"知识"也不再写死，而是从资料库里按需检索；连"研究话术"也不再写死，而是靠反思模块自我迭代。**组件化是核心，工作流是灵魂**——今天你撸了 DeepResearch 复刻的第一块地基（检索与知识库基座），以后遇到任何行业，都是"换数据、调工作流"而已。Hour 3 会在它之上加工具调用，Hour 4 用 LangGraph 串成工作流，Hour 5 加记忆，Hour 6 做评测交付。

---

## 阅读资料

- **Milvus 官方文档（中文）**：https://milvus.io/docs/zh
- **BAAI/bge-m3 模型**：https://huggingface.co/BAAI/bge-m3
- **LlamaParse（文档解析）**：https://docs.llamaindex.ai/en/stable/cloud/llama_parse/
- **OpenAI Python SDK**：https://github.com/openai/openai-python
