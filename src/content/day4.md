> **第 4 小时 · 导学** ｜ 用 LangGraph 把 Agent 编排成「工作流」，并接上数据分析能力（Text-to-SQL + 代码解释器）

> **本节动手依赖**：`pip install langgraph langchain-openai langfuse`；如需本地模型可加 `langchain-deepseek`。

上一小时我们讲清楚了工具调用（Function Calling 四种模式）和系统设计三形态，也用 Redis 落地了短期记忆。但你有没有发现一个问题——这些"零件"散着，真正要做一个能用的 Agent，得有人把它们**串成一条可控的流程**：先判断意图、再规划调哪些工具、执行完反思够不够好、不够就重来。

这一小时，我们就来解决"怎么串"。一句话：**组件化是核心，工作流是灵魂**——这句话我们第二小时说过，今天它终于有了落地的工具：**LangGraph**。

另外，光会 RAG（Hour 2）还不够——一套深度调研系统还得会**看数**：分析师问"市值最大的五只银行股是哪些""帮我画一张行业走势图"，它得真能查库、真能画图。这就是本课要给你的两大新武器：**Text-to-SQL** 和 **代码解释器**。

---

## 一、为什么需要框架？别被框架绑架

前面三小时我们一直强调：**理解底层原理后，框架只是顺手的工具**。你手写一个 Agent Loop 没问题，但工程里要循环、要条件分支、要状态管理、要调试监控，纯手写很快就乱。所以招聘市场上要的框架，我们选 **LangGraph** 重点讲。

三大框架怎么选，一目了然：

![三大框架对比](/hour4-framework.svg)

一句话选型：**线性测试用 LangChain，复杂图结构 Agent 用 LangGraph，产品运营搭简单流程用 Dify**。

> 经验谈：LangGraph 看起来概念多，但只要你把底层 Agent 工程设计（Hour 3 的规划/工具/记忆/反思）吃透了，它学起来非常快——因为图里的"节点"就是你写的工具函数，"边"就是流程控制，"状态"就是你之前用 Redis 存的那堆东西。

---

## 二、LangGraph 四大核心概念

记住四样东西就够了：**State（状态）、Node（节点）、Edge（边）、Graph（图）**。

![LangGraph 四大概念](/hour4-concepts.svg)

- **State 状态**：执行中会变化的变量（用户信息、消息、意图、画像）。分普通状态（直接覆盖）和 **reducer 状态**（增量追加，多轮对话全靠它）。
- **Node 节点**：工作流里每一步的执行逻辑，本质就是个**函数**——读 State 当输入，写 State 当输出。
- **Edge 边**：连接节点的线。普通边固定顺序 A→B；**条件边**由路由函数决定走哪条分支，还能指向自己形成**循环**。
- **Graph 图**：Node + Edge 连起来就是图，执行时不断读写 State，编译后 `app.invoke()` 跑起来。

最小可运行示例（先把 State 和图搭起来）：

```python
from typing_extensions import TypedDict
from typing import Annotated
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

# 1. 定义状态（带 reducer，消息自动追加）
class ChatState(TypedDict):
    messages: Annotated[list, add_messages]

# 2. 定义节点（就是普通函数）
def agent(state: ChatState) -> dict:
    return {"messages": ["Agent: 我在思考..."]}

# 3. 建图、加节点、加边
graph = StateGraph(ChatState)
graph.add_node("agent", agent)
graph.add_edge(START, "agent")
graph.add_edge("agent", END)

# 4. 编译运行
app = graph.compile()
print(app.invoke({"messages": ["你好"]})["messages"])
```

看到没？`add_node` / `add_edge` / `compile`——和 Hour 3 讲的"先设计工作流，再写每个节点"一模一样，只是换了套 API。

---

## 三、可测试性是灵魂：用 Langfuse 监控每一步

一个 Agent 框架**可不可监控**，决定了你能不能把它用在生产里。LangGraph 配 Langfuse，三行代码就能监控每个节点的输入输出：

```python
from langfuse import observe, Langfuse

@observe()                       # 装饰节点，自动上报
def double_numbers(state):
    return {"doubled": [n*2 for n in state["numbers"]]}

# ... 编译后运行，去 localhost:3000 看每个节点的 I/O
langfuse = Langfuse()
langfuse.flush()
```

> 金句：**Agent 框架的可测试性非常重要！** 你不能跑起来一团黑盒，出了问题不知道卡在哪个节点。Langfuse（或同类工具）让你"每步看得见"。

---

## 四、流程控制：条件边、循环、多分支

这是 LangGraph 比纯线性链条强的地方——它能表达**决策和循环**。

**① 条件边**（像 Hour 1 客服的"要不要调工具"）：

```python
def should_continue(state) -> str:
    last = state["messages"][-1]
    if hasattr(last, "tool_calls") and last.tool_calls:
        return "tool"          # 去工具节点
    return "end"               # 直接结束

graph.add_conditional_edges("agent", should_continue,
                            {"tool": "tool", "end": END})
```

**② 循环**（反思不够好就重来，正是 Hour 1 讲的"反思迭代"）：

```python
def should_continue(state) -> str:
    if state["count"] < state["max_count"]:
        return "increment"     # 回到自己，继续循环！
    return "end"
```

**③ 多条件分支**（研报场景：数据查询 / 深度分析 / 研报检索 / 一般回答）：

```python
def route(state) -> str:
    return {"order": "handle_order", "refund": "handle_refund",
            "inquiry": "handle_inquiry"}.get(state["request_type"], "handle_unknown")
```

呼应一下：这些分支判断，就是 Hour 1 那个"智能客服 Agent"里"自动识别用户意图"的真正落地方式。

---

## 五、集成 LLM：聊天机器人 + 多轮 + 流式

用 LangGraph 搭个会多轮对话的机器人，关键点就一个——**MessagesState 自带 reducer，消息自动累加**，天然就是"记忆"：

```python
from langgraph.graph import MessagesState, StateGraph, START, END
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(
    model="deepseek-chat",                       # 本课统一用 DeepSeek
    api_key="sk-xxxx",                           # 换成你自己的 Key
    base_url="https://api.deepseek.com/v1",      # Hour 1 配过的端点
)

def chatbot(state: MessagesState) -> dict:
    return {"messages": [llm.invoke(state["messages"])]}

graph = StateGraph(MessagesState)
graph.add_node("chatbot", chatbot)
graph.add_edge(START, "chatbot")
graph.add_edge("chatbot", END)
app = graph.compile()
```

多轮对话？把 `state["messages"]` 不断传进去就行。流式输出？`app.stream(..., stream_mode="messages")` 就能逐字吐字（打字机效果）。

> 注：原资料用阿里百炼 `qwen-max`，已全部切到 Hour 1 的 **DeepSeek**；想用 Qwen 把 `base_url` / `model` 换回即可。

---

## 六、工具调用：把 Hour 3 的 Function Calling 接进来

LangGraph 已经帮你封装好了工具节点，不用自己写循环：

```python
from langchain_core.tools import tool
from langgraph.prebuilt import ToolNode

@tool
def query_stock(code: str) -> str:
    """查询指定公司的股票代码、最新价与市盈率。"""
    return f"{code}：最新价 28.6，市盈率 15.2"

tools = [query_stock]
llm_with_tools = llm.bind_tools(tools)
tool_node = ToolNode(tools)

def should_use_tools(state) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else "end"

graph.add_conditional_edges("llm", should_use_tools, {"tools": "tools", "end": END})
graph.add_edge("tools", "llm")     # 工具执行完，回到 LLM 整结果
```

看到没？这就是 Hour 3 讲的"链式调用 + 反思"用框架一键实现。图还能可视化：`app.get_graph().draw_mermaid()` 复制到 mermaid.live 就能看流程图。

---

## 七、记忆：短期用 MessagesState，长期用 Sqlite 持久化

Hour 3 我们用 Redis 存短期记忆，LangGraph 原生就支持，而且更省事：

- **短期记忆**：靠 `MessagesState` 的 reducer，多轮上下文自动保留。
- **长期记忆**：用 `SqliteSaver` 把对话落盘，程序重启也不丢。
- **会话隔离**：靠 `thread_id`——用户 A 和用户 B 用不同 id，记忆互不串。

```python
from langgraph.checkpoint.sqlite import SqliteSaver

memory = SqliteSaver.from_conn_string("chat_history.db")
app = graph.compile(checkpointer=memory)

# 每次调用带 config，用 thread_id 区分用户
app.invoke({"messages": [HumanMessage("我叫小明，研究银行板块")]},
           config={"configurable": {"thread_id": "user_a"}})
```

> 工程真相：工业级实现里短期记忆本质就是"上下文窗口 + 内存缓存"；长期记忆才落库。LangGraph 把这层包装好了，但你得理解它背后和 Hour 3 的 Redis 是一个道理。

---

## 八、Text-to-SQL：让销售经理用大白话查数据库

企业积累了大量结构化数据（内部研报库、行情表、财务表），但业务人员不会写 SQL。Text-to-SQL 就是把"市值最大的五只银行股"自动变成一条 SQL——DeepResearch 里"万集科技的股票代码"这类查询，背后就是它。

流程如图所示：

![Text-to-SQL 流程与 JOIN](/hour4-text2sql.svg)

核心两步：**① 把 schema（表头/字段含义）拼进 prompt**，模型才知道字段叫什么、怎么 JOIN；**② 执行前做安全校验**（防 DELETE、防越权）。

工程化痛点（面试能讲）：
- 100+ 张表别全塞 schema，先**检索相关表**再传；
- 歧义消解（"下个月"指哪天？）；
- 用 **badcase 闭环**迭代：建测试集 → langfuse 定位错在哪 → 改 prompt / 加 few-shot / 写清元数据，两三轮把准确率推到 **95%+**；
- 剩下 5% 兜不住就**转人工**。

---

## 九、代码解释器：给 Agent 装上"画图的手"

大模型自己不会执行代码。要让它"画一张行业走势图""做个回归预测"，就得接**代码解释器**——本质是套安全沙箱：

![代码解释器沙箱流程](/hour4-sandbox.svg)

流程：LLM 生成代码 → **安全检查**（禁删库、读文件、网络等危险操作）→ 去冗余 import → 安全沙箱执行 → 捕获 stdout 和图 → 回大模型整合成"文字+图"。

> 这正是 Claude Code / Cursor 每次让你「确认是否执行」的实现原理——安全检查里定义了必须人工确认的操作。

---

## 十、整体工作流：DeepResearch 的金融研报研读器

到这，我们可以把 Hour 2 的 RAG、本课的 Text-to-SQL / 代码解释器 / 联网检索，用 LangGraph 串成一条**带反思闭环**的工作流——这正是 DeepResearch 里"金融研报研读器"的真实架构：

![DeepResearch 金融研报研读器工作流](/hour4-workflow.svg)

- **Router**：意图识别（数据查询 / 深度分析 / 研报检索 / 一般回答）
- **Planner**：规划这次调哪些工具、入参是什么
- **Executor**：并行执行 RAG / Text-to-SQL / 代码解释器 / 联网
- **Reflect**：反思结果够不够好、缺什么
- **Critic**：修正并给终答；不够就回 Planner 再迭代（红虚线循环）

真实案例：用户问"市值最大的五只银行股，用 Python 算平均市盈率，并搜最新银行政策新闻综合研判"——系统多轮迭代，调用 Text-to-SQL 取行情、代码解释器算指标画图、联网取政策，最终给出带图的分析。这就是"工作流是灵魂"的最佳注脚——**框架没发明新能力，它只是把你前几小时学的规划、工具、记忆、反思，画成一张能跑、能监控、能迭代的图**。

---

## 十一、课后作业

**作业 1（必做·跑通）**：装好 `langgraph` + `langchain-openai`，把第二节的"四大概念最小示例"跑通，确认能 `app.invoke` 出结果。把 `base_url` 换成 DeepSeek。

**作业 2（必做·工具）**：在第六节基础上，新增一个 `calc_pe(price, eps)` 工具（算市盈率），验证 Agent 能自动决定调用它。

**作业 3（选做·Text-to-SQL）**：仿照第八节，用一张你自己的表（Excel 导出成 SQLite 即可），写 prompt 让模型把"XX 最高的记录"转成 SQL 并查出结果；记录你做了几次迭代、准确率变化。

**作业 4（进阶·串工作流·复刻）**：基于本课讲的 DeepResearch 金融研报研读器架构（Router→Planner→Executor→Reflect→Critic），用 LangGraph 把这套工作流**落成你自己的代码骨架**——至少实现 Router（意图识别）+ Executor（接入 RAG / Text-to-SQL / 代码解释器 三个工具之一）+ Reflect 反思闭环。下节课我们再把记忆和多 Agent 接进去。

**提交要求**：把作业 1–2 的运行截图 + 作业 4 的流程图，整理到一个文档里；作业 3 附上你的迭代记录（这是你简历里"端到端准确率 X%→Y%"的原始素材）。

---

> **作者感悟（续）**：学到这你会发现，从 Hour 1 的"一句话生成的 agent 不如意"，到今天能用框架把 RAG、SQL、代码解释器、记忆、反思全部串起来——中间的差距，不是某个神奇 API，而是**你对工作流的理解深度**。框架会变（LangChain / LangGraph / Dify），但"规划→工具→记忆→反思"这套底层逻辑不会变。把灵魂握在手里，换什么框架都不慌。

---

## 阅读资料

- **LangGraph 官方文档**：https://langchain-ai.github.io/langgraph/
- **Langfuse 监控文档**：https://langfuse.com/docs

> 说明：文中密钥处均为 `sk-xxxx` 占位，请替换为你自己的 API Key；代码以教学最小可运行为目标，案例统一以 **DeepResearch** 为样板（金融研报研读器 / 行业数据库查询），生产化请参考官方文档与工程化改进方案。本课模型统一用 DeepSeek（`https://api.deepseek.com/v1` + `deepseek-chat`）；原资料使用阿里百炼 `qwen-max`，可互相替换。
