# 第 3 小时 · Agent 的「工具调用」与「系统设计」决策核心

> **第 3 小时 · 决策核心** ｜ 把第 1 小时那句"生成的 agent 大多不如意"真正掰开：为什么不如意？因为它只"会说"不会"调用"、只"单打独斗"不会"分工协作"。这一小时我们钻进 Agent 的引擎舱——先搞懂工具到底怎么调，再学会怎么把系统搭对。

> **本节动手依赖**：`pip install openai python-dotenv redis`；Redis 需本地或 Docker 起一个实例（`docker run -d -p 6379:6379 redis`）。

上一小时我们造出了 DeepResearch 的**检索与知识库基座**——那是复刻 DeepResearch 的第一块地基。这一小时，我们在这块基座之上加**工具调用**与**系统编排**，继续亲手复刻 DeepResearch 的每一块：把 Function Calling 讲透，再看一个真正能用的 Agent 系统到底有哪几种搭法。你随时拿 H2 的检索基座对照着学。

> 记牢 Hour 2 那句话，它今天会继续发光：**组件化是核心，工作流是灵魂。** 今天你会明白，为什么"工作流是灵魂"——因为同样的零件，搭法不同，能力天差地别。

> **关于本资料**：本小时改编自一份 Agent 实战讲课记录（原题围绕"新能源车企销售培训"与 Function Calling 深度讲解，并发布 **DeepResearch 全代码**）。本课件以 **DeepResearch** 为真实样板（用"生成电动车市场深度分析报告"等多智能体案例），并把示例模型统一切到你在 Hour 1 配置的 **DeepSeek**（`https://api.deepseek.com/v1` + `deepseek-chat`）。原课程用的是阿里百炼 `qwen-plus`，两者 Function Calling 接口完全兼容，你换回 `base_url` 与 `model` 即可。

---

## 一、从单 Agent 到多 Agent（架构升维）

先回答一个面试高频题：**单 Agent 不够吗？为什么要多 Agent？**

Hour 1 我们讲了单体 Agent 的三大核心（规划 / 工具 / 记忆）。它长这样：

![单体 Agent vs 多 Agent 架构](/hour3-arch.svg)

**单 Agent 的瓶颈**有三个，很实在：
1. **上下文窗口有限**。把所有流程、所有规则、所有中间结果都塞进一个 system prompt，模型注意力会被稀释，输出变差。
2. **误差累积**。一步错，后面全错，没有"第二个人"帮你复核。
3. **深度有限**。一个脑子既想规划、又想写代码、又想测试，样样稀松。

**多 Agent 的核心机制就八个字：分治 + 压缩。**
- **分治**：调度者（Orchestrator）把大任务拆给不同的 Agent（Workers），每个 Agent 只专注自己的子任务。
- **压缩**：每个 Worker 干完，把结果"压缩"成低噪信息回传给调度者，而不是把一坨原始过程全堆上去。

架构上分三层：**调度层**（拆任务、决定用哪些 Agent、汇总质检）、**执行层**（多个独立单体 Agent）、**共享层**（共有记忆 / 向量库 / 中间输出）。

> **套壳到 DeepResearch**——以"生成电动车市场深度分析报告"为例：规划 Agent 先定研究大纲 → 分发多个研究 Worker 各自搜集资料 → 数据 Worker 做清洗建模 → 报告 Worker 汇总成稿；各 Worker 共享行业资料层（共享记忆），通过共享记忆协作。这就是多 Agent。

对照 Hour 1 三大核心，多 Agent 其实是"把每个核心再拆一层"：规划被拆成"调度者的拆解 + 每个 Worker 自己的规划"；工具被所有 Worker 共享；记忆变成"共享层"。

---

## 二、Function Call 深度理解（核心实操）

多 Agent 听着宏大，但它的地基是**单工具调用**。先把这一个搞透，后面全通。

### 2.1 单个工具调用：为什么加个 tool list 就能调工具？

大模型本身只会"说话"。所谓 Function Calling，本质是：**你把"可用的工具清单"告诉模型，模型在需要时就输出"我要调哪个函数、参数是什么"，由你的 Python 代码去真正执行，再把结果喂回模型。**

```python
import os, json, random
from openai import OpenAI
from dotenv import load_dotenv
load_dotenv()

client = OpenAI(api_key=os.getenv("DEEPSEEK_API_KEY"),
                base_url="https://api.deepseek.com/v1")

USER_QUESTION = "北京的天气怎么样？"

# ① 工具清单：告诉模型"你能调什么"
tools = [{
    "type": "function",
    "function": {
        "name": "get_current_weather",
        "description": "当你想查询指定城市的天气时非常有用。",
        "parameters": {
            "type": "object",
            "properties": {
                "location": {"type": "string",
                             "description": "城市或县区，比如北京市、杭州市。"}
            },
            "required": ["location"],
        },
    },
}]

# ② 真正的工具函数（在 Python 侧执行）
def get_current_weather(arguments):
    weather = random.choice(["晴天", "多云", "雨天"])
    return f"{arguments.get('location')}今天是{weather}。"

def get_response(messages):
    return client.chat.completions.create(
        model="deepseek-chat", messages=messages, tools=tools)

# ③ 主流程
messages = [{"role": "user", "content": USER_QUESTION}]
response = get_response(messages)
assistant_msg = response.choices[0].message
messages.append(assistant_msg)          # 关键：含 tool_calls 的回复必须先入历史

if assistant_msg.tool_calls:
    for tool_call in assistant_msg.tool_calls:
        func_name = tool_call.function.name
        arguments = json.loads(tool_call.function.arguments)
        call_id   = tool_call.id
        tool_result = get_current_weather(arguments) if func_name == "get_current_weather" else "未知工具"
        # ④ 把工具结果封装成 tool 消息，回填进历史
        messages.append({
            "role": "tool",
            "tool_call_id": call_id,
            "content": tool_result,
        })
    final = get_response(messages)        # ⑤ 模型看到工具结果，生成最终回答
    print(final.choices[0].message.content)
```

**两个必须懂的细节，少一个就报错：**
- `description` 不是注释，它**直接控制模型"何时调、怎么传参"**。写得含糊，模型就乱调。
- 含 `tool_calls` 的 assistant 消息**必须先追加进 `messages`**，再把 `tool` 结果追加进去。顺序错了，API 会报"找不到前置的工具请求"。

整个流程如图所示：

![Function Calling 单工具调用流程](/hour3-fc.svg)

### 2.2 多工具选择调用：让模型自己挑

结构完全一样，只是 `tools` 里多注册几个函数，再加一张"名字→函数"的映射表：

```python
FUNCTION_MAP = {
    "get_current_weather": get_current_weather,
    "calculate_math":      calculate_math,
    "translate_text":      translate_text,
    "web_search":          web_search,
}
# 调用时：func = FUNCTION_MAP[func_name]; tool_result = func(arguments)
```

模型根据用户问题**自主选择**目标工具——问天气走天气、问数学走计算、问外文走翻译。你不用写 `if/else` 去判断，判断权交给了模型。

### 2.3 多工具链式调用：上一步的输出，是下一步的输入

这是 Agent "自主干完多步"的关键。核心心法一句话：**让主循环多转几轮**——只要模型还在要工具，就继续跑。

```python
def run_chain_agent(user_request, max_steps=6):
    messages = [
        {"role": "system", "content": "你是全能助手，自主规划步骤：先搜索、再总结、再发邮件。"},
        {"role": "user", "content": user_request},
    ]
    for step in range(max_steps):
        resp = client.chat.completions.create(model="deepseek-chat", messages=messages, tools=tools)
        msg = resp.choices[0].message
        messages.append(msg)
        if not msg.tool_calls:          # 不再要工具 = 任务完成
            return msg.content
        for tc in msg.tool_calls:       # 有工具就执行、回填，然后进入下一轮
            args = json.loads(tc.function.arguments)
            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "content": str(FUNCTION_MAP[tc.function.name](args)),
            })
    return "达到最大步数，任务仍未完成。"
```

理解 `messages` 列表像"滚雪球"一样不断追加，是掌握 Agent 的核心。以"查阿里巴巴财报→写总结→发邮件"为例：Round 0 只有用户问题；Round 1 模型决定先搜索，追加一条 `tool_calls`；Round 2 追加搜索结果；Round 3 模型把"总结"隐式变成邮件的 body 参数，追加一条发邮件的 `tool_calls`；Round 4 追加发送结果——直到模型觉得齐了，输出最终回复。**注意那个最精彩的点：模型把"总结"这个动作，悄悄转化成了下一工具的参数。**

### 2.4 多工具并行调用：互不依赖就一起跑

当多个工具的输入彼此独立（比如旅游时同时查新闻、天气、汇率），让它们**并行**调用，最后汇总。真实场景里，链式调用和并行调用通常**共存**：先并行拿互不依赖的信息，再用链式调用一步步整合。

```python
from concurrent.futures import ThreadPoolExecutor, as_completed

# 模型一次性输出 5 个 tool_calls（北京天气/巴黎天气/北京新闻/巴黎新闻/汇率）
# 用线程池并行执行，结果乱序回来也没关系——靠 tool_call_id 一一对应
with ThreadPoolExecutor(max_workers=5) as ex:
    futures = {ex.submit(FUNCTION_MAP[tc.function.name],
                         json.loads(tc.function.arguments)): tc
               for tc in assistant_msg.tool_calls}
    for fut in as_completed(futures):
        tc = futures[fut]
        messages.append({"role": "tool", "tool_call_id": tc.id, "content": str(fut.result())})
final = get_response(messages)   # 5 个结果到齐，模型汇总回答
```

四种调用模式小结：**单工具**（会调）→**多工具选择**（会挑）→**链式**（会分步、上步喂下步）→**并行**（会并发、最后汇总）。

> **两句金句，刻进骨头里：**
> 1. **不是工具越多越好，而是用最简单的系统达到最好的效果。**
> 2. **从业务场景出发去设计架构流程，不要 YY。** 你看 OpenAI / Google 的 DeepResearch，本质上就"只"集成了一个网络搜索工具，却玩出了花——强不在工具数量，强在**工作流怎么设计**。

---

## 三、Agent 系统设计三形态（决策核心）

会调工具只是"手脚"，真正区分水平的，是**怎么把工具和工作流组装成系统**。业界主流就三种形态，对应不同复杂度：

![Agent 系统设计三形态](/hour3-design.svg)

### 3.1 Simple Workflow / Prompt Chain（提示词链）

流程固定时，把任务拆成连续步骤，**上一步的输出直接当下一步的输入**。比如博客生成流水线：

```python
def run_blog_workflow(topic):
    analysis  = get_completion("1-主题分析", f"分析主题「{topic}」的受众/关键词/切入点")
    outline   = get_completion("2-大纲",     f"基于分析报告写大纲：\n{analysis}")
    draft     = get_completion("3-撰写",     f"基于大纲写初稿：\n{outline}")
    final     = get_stream_completion(f"基于初稿做SEO优化：\n{draft}")  # 最终流式输出
    return final
```

本质：**用时间换效果**——每一步只做一件事、做到最优，可控性、一致性都强，幻觉更低。ChatGPT 的"深度研究"模式、很多博客流水线都是它。

### 3.2 React + Reflection（思考·行动·反思）

在固定流程里引入一个 **Reflection（反思）模型**，对生成结果自我评估、错误分析、策略调整，不通过就重来。它天然适配 Hour 1 讲的"反思迭代"。

最经典的例子就是**智能客服查订单**：用户在淘宝买东西出问题，客服可能先要订单号 → 查物流 → 若正常直接答，若异常再查商家/执行退款工具。路径不确定、原因多样，需要**动态决策 + 反思**：查到"地址缺失"就反思"要不要继续追问/补发"，满意了才返回用户。代码上就是 `Plan → Act → Observe → Reflect` 的循环，设一个最大重试轮数，达成条件或达上限就跳出。这就是现在 DeepResearch 类产品的核心实现方式。

### 3.3 Multi-Agent / DeepResearch（调度者 + 执行者）

最复杂的一档。一个**调度器（Orchestrator）**负责任务拆解、决定调用哪些 Worker、汇总质检；多个**执行者（Workers）**各自是带 React-Reflection 的小 Agent；结果汇总后做质检，不通过（如分数没到阈值）就**再次拆解、再分发**，直到输出合格报告。

```text
输入主题 → 调度器拆解子任务 → 并行分发 N 个 Worker
        → 各 Worker 用 React-Reflection 各自研究 → 汇总
        → 质检（≥阈值?）→ 通过则输出 / 不通过则补充研究再迭代
```

真实项目里这套系统拆成几个文件（你在 H6 会看到完整代码）：工作流定义在 `main.py`、提示词写在 `prompt.py`、Workers 定义在 `workers.py`、工具列表在 `tools.py`。可调的配置有八项——大模型、API、Agent、研究任务、最终报告、迭代、质检、智能终止。

关键配置思维（来自真实 DeepResearch 项目）：Worker 并行上限、单个 Worker 搜索深度、最大迭代次数、质检分数阈值、智能终止（连续几次提升 <5 分就停）、来源白名单（优先 `.gov` / `.edu`）。**体验一下就好**：这类任务一次跑十分钟起，本质是"时间换深度"。

### 三形态怎么选？（面试常考）

| 形态 | 流程确定性 | 适合场景 | 复杂度 |
|---|---|---|---|
| Prompt Chain | 高（SOP 固定） | 博客生成、报告流水线 | ★ |
| React + Reflection | 中（路径动态） | 智能客服、代码调试、数据分析 | ★★ |
| Multi-Agent | 低（开放探索） | DeepResearch、竞品调研 | ★★★ |

> 一句话：**新场景先想清楚"业务里人是怎么拆步骤的"，再选形态——别一上来就堆几十个工具炫技。**

---

## 四、短期记忆怎么实现（Redis）

Hour 1 讲"记忆贯穿全程"，Hour 2 的对话上下文就是短期记忆。但它**存在哪**？多轮对话的上下文窗口，底层其实有两层存储：

![短期记忆 Redis 流程](/hour3-redis.svg)

- **持久化存储（慢·磁盘）**：MySQL / MongoDB，长期保存对话历史，绑定 `user_id + session_id`。
- **缓存 Redis（快·内存）**：当前正在聊的上下文放这里。Redis 延迟 < 1ms，而磁盘 IO 要 10~100ms——这就是为什么多轮对话用 Redis 扛实时。

**Redis 里的真实流转**（每次请求都是"读历史 → 存新消息"）：
1. 用户请求发给后端，后端请求大模型；
2. 把当前 `messages` 存入 Redis；
3. 大模型生成新回复，**把回复拼接进 `messages` 再存回 Redis**；
4. 下次请求，从 Redis 读历史，继续拼、继续存。

```bash
# Redis 常用命令速查
ping              # 检查连接是否成功
rpush <key> <val> # 从右侧把一条消息推入列表（保存历史）
lrange <key> 0 -1 # 查看全部历史
expire <key> 3600 # 设置会话 1 小时过期（过期触发持久化）
del <key>         # 删除会话
```

```python
import redis, json
r = redis.Redis(host="localhost", port=6379, db=0)

def chat(session_id, user_input):
    # 读历史
    history = [json.loads(m) for m in r.lrange(session_id, 0, -1)]
    history.append({"role": "user", "content": user_input})
    reply = client.chat.completions.create(model="deepseek-chat", messages=history).choices[0].message.content
    history.append({"role": "assistant", "content": reply})
    # 存新消息
    for m in history:
        r.rpush(session_id, json.dumps(m, ensure_ascii=False))
    r.expire(session_id, 3600)
    return reply
```

短期记忆就这一件事：**把对话历史当"滚雪球"的列表，每次都读全量、拼新的、再存回去**。长期记忆（用户画像、向量库）我们在 Hour 2 的 Milvus 已经做过——它只是"更大、更久的共享层"。

---

## 五、面试重点 & 作者感悟

**本章面试重点（背下来）：**
1. 说清 Agent 本质：从"问答"跨越到"端到端完成复杂任务"，体现在流程、工具、记忆三层。
2. 能在新场景**设计** Agent 工作流，并选对形态（Prompt Chain / React / Multi-Agent）。
3. 讲清系统编排：调度器怎么拆、Worker 怎么干、组件怎么设计、**组件化是核心、工作流是灵魂**。
4. 知道怎么优化各部分（调度器、plan 模块、跳出机制、上下文工程）。
5. 知道怎么**评估**结果（最后一课会专门讲）。

> **作者感悟（续）**：Hour 1 说 Agent 是"流水线 2.0"——写死的每一步被换成"模型自己决定下一步"。Hour 2 我们把"知识"也从写死变成"按需检索"。这一小时再升一层：**连"系统结构"也不再写死**——单 Agent 不够就拆成多 Agent，简单任务用链、复杂任务用调度。你写的不是一套固定程序，而是一个"会自己组织自己"的引擎。组件化是核心，工作流是灵魂，这句话你现在应该尝出味道了。

---

## 课后作业

目标：亲手跑通"工具调用"的四种模式，并设计一个属于你自己的 Agent 工作流。

**作业 1（必做）· 跑通单工具 + 多工具调用**
按第二节，用 DeepSeek 跑通"天气查询"单工具调用；再注册"计算""翻译""搜索"三个工具，让模型自主选择一个回答你的问题。
*提交：一段运行日志截图（要能看到模型输出的 `tool_calls` 与最终回答）。*

**作业 2（必做）· 实现链式调用**
用 2.3 的 `run_chain_agent` 主循环，接上"网络搜索 + 写邮件"两个工具，让 Agent 自己查信息、总结、发邮件（邮箱可模拟）。
*提交：任务描述 + 最终输出。*

**作业 3（选做）· 画一张你的 Agent 系统设计图**
不写代码，用文字或草图设计你方向（电动车市场分析 / 研报 / 你的练习项目……）的 Agent：选哪种形态？几个 Worker？共享什么记忆？对照 Hour 1 三大核心写下来。
*提交：一张设计说明（可手绘拍照）。*

**作业 4（进阶）· 接上短期记忆**
把 2.3 的链式 Agent 接上第四节的 Redis，让它跨多轮"记得"之前查过什么。
*提交：两轮对话截图，证明第二轮能引用第一轮的结果。*

提示：DeepSeek 的 Function Calling 与 OpenAI 接口一致；`BOCHA_API_KEY` 等第三方 Key 按需申请，缺失时搜索类工具会返回占位提示，不影响主流程理解；**密钥务必换成你自己的，别提交到仓库**。

---

## 阅读资料

- **OpenAI Function Calling 文档**：https://platform.openai.com/docs/guides/function-calling
- **DeepSeek API（兼容 OpenAI）**：https://api-docs.deepseek.com/
- **阿里百炼 Function Calling（原课程所用）**：https://help.aliyun.com/zh/model-studio/
- **Redis 官方文档**：https://redis.io/docs/latest/
