# OpenHands 拆解与讲解（单 Agent · 自主编码智能体）

## 项目概览
OpenHands（OpenHands/OpenHands）是开源的**自主软件工程智能体**（"AI-Driven Development"）。它的目标是：给一个 LLM 一个开发任务（修 bug、写功能、重构），它能在**沙箱环境**里自己读代码、改文件、跑命令、看结果，闭环完成，而不是只给你一段建议。GitHub 约 8.3 万 star，后端 Python、前端 TypeScript，核心是一个「单 Agent + 事件流 + 控制器」的循环，代码执行隔离在 Docker 沙箱里。它是「单 Agent」这一类里最值得拆解的生产级样本——因为它把 AgentOps 基线的 Agent loop / Executor / 代码沙箱 / Memory / Guardrails 几乎全部点亮了。

## 为什么需要它（需求 → 失败）
写代码这件「需要持续试错」的活，纯聊天 LLM 干不好：它给你一段代码，你贴进编辑器、跑、报错、再贴回去问——人在中间当「复制粘贴 + 运行」的搬运工，效率低且上下文割裂。朴素方案（"让 LLM 直接输出整文件"）会崩在三处：
- **无环境反馈**：LLM 看不见真实运行结果（编译错、测试红、日志），只能凭记忆猜，幻觉率高。
- **长任务失忆**：多步任务里，前面改了什么、为什么改，纯对话记不住，后面越改越乱。
- **安全边界缺失**：让 LLM 直接在你机器上跑命令，等于把 shell 权限交给一个会幻觉的模型，风险不可控。

OpenHands 的应对：把 Agent 放进**沙箱 + 事件流**里——Agent 每步只产生一个「动作」（Action），由控制器在隔离环境执行，把「观察」（Observation，如命令输出、报错）写回事件流，Agent 下一步基于完整事件流再决策。一句话：**它把「人肉搬运运行结果」变成「环境自动反馈」，把「裸奔执行」变成「沙箱隔离」。**

## 架构拆解（AgentOps 完整基线对照）
下面用 AgentOps 完整架构基线（redmaplewww/agentops-awesome-list）的维度拆 OpenHands。关键前提：**OpenHands 核心是「一个 Agent 驱动一条事件流」的单 Agent 系统**（新版有可选的 micro-agent 委派，但主循环是单 Agent）。所以它点亮了单 Agent 几乎所有核心组件，而多 Agent 注册/路由是 weak（仅为可选委派）。

| 基线组件 | 分级要求 | 状态 | 证据 | 缺口 / 理由 |
|---|---|---|---|---|
| Runtime · Agent loop | required(T3) | present | 控制器循环：Agent 产 Action → 沙箱执行 → 写 Observation 回事件流 → 再决策 | 标准 plan-act-observe |
| Runtime · Planner | lightweight | present | CodeActAgent 在每次思考里隐含规划（写多步代码）；可接规划策略 | 轻量规划 |
| Runtime · Executor | required | present | 控制器执行 Action（编辑文件、跑 shell、调浏览器/Notebook） | 执行齐全，含代码执行 |
| Runtime · Reflector | optional | weak | Observation（报错/输出）回流即一种反馈；但无显式「自我诊断纠错」模块 | 反馈式，非反思式 |
| Runtime · Terminator | required | present | 达到 max_steps 或 Agent 返回终止动作即停 | 有终止条件 |
| Model/context · Model layer | required | present | 可插拔 LLM（OpenAI/Claude/本地等），支持多模型 | 多模型可配 |
| Model/context · Context assembly | required | present | 事件流 + 当前文件/环境状态组装给 LLM 的上下文 | 上下文组装齐全 |
| Memory · 工作/短期/长期 | lightweight | present | 事件流即「长期记忆」（全程动作/观察可追溯）；长任务用摘要压缩 | 记忆即事件流 |
| Tools · 代码沙箱 | required(代码执行) | present | Docker 沙箱隔离执行；文件/命令/浏览器/Notebook 工具 | 真·代码执行沙箱（区别于多数纯 RAG 库） |
| Evidence & gates · 台账/门禁 | optional(T3) | weak | 动作需确认机制（confirmation）；但缺「项目台账 + 证据门禁」概念 | 二次开发应自建 PROJECT_LEDGER |
| Quality · Observability | required | weak | 有 UI 展示事件流/轨迹；但 token 成本、每步耗时、动作成功率的细粒度 trace 不足 | 生产需更细 trace |
| Quality · Evaluation | lightweight | weak | 关联 SWE-bench 等基准；但内置 eval 套件不算完备 | 依赖外部 benchmark |
| Multi-agent · 注册/路由/仲裁 | optional | weak | 新版有 micro-agent 委派（可选子 Agent）；但非核心注册/路由/仲裁体系 | 核心单 Agent，委派可选 |
| Protocols · MCP boundary | optional | present | 支持 MCP 工具接入 | 已接 MCP |
| Runtime platform · Deployment | required | present | Docker 部署 + VSCode 插件 + CLI；有真实服务化形态 | 可部署 |
| Guardrails · 提示注入防护 | required | weak | 沙箱隔离降低破坏半径；但 Agent 会读外部仓库/网页，注入风险仍在 | 需对外部输入做净化 |

（状态：present=已实现且有证据；weak=部分实现/文档不足/缺恢复与归属；missing=未找到证据；intentionally-not-needed=对该定位明确不需要。）

## 难度定级（T3 及理由）
定级 **T3 生产级项目**。理由：它有**真实的代码执行沙箱**（最硬的外部副作用之一）、可服务化部署、处理外部代码与网络、消耗真实算力。它比 RAG 类库（无需执行代码）风险面更大，因此 Guardrails 与可观测性的要求更高。它不是 T4 多租户 Agent 平台，所以多 Agent 注册、RBAC 等按 T4 要求的组件对它属于「不需要」。

## 关键技术点讲解
**1) 事件流（EventStream）作为单一事实源**
OpenHands 所有「动作」和「观察」都顺序写进一条事件流。这是它的记忆，也是状态。好处：Agent 任何时候都能看到「我之前干了什么、环境回了什么」，不会失忆；人类也能回放整条轨迹做审计。理解这点：事件流 = 单 Agent 的「黑匣子 + 工作记忆」合体。

**2) Action–Observation 循环（plan-act-observe 真身）**
控制器（Controller）是发动机：Agent 输出一个 Action（比如「编辑 main.py 第 10 行」或「运行 pytest」）→ 控制器在沙箱执行 → 产出 Observation（命令输出/报错）→ 追加进事件流 → Agent 基于新流再产下一个 Action。这就是经典 Agent 循环在真实软件工程里的落地。

**3) CodeAct 范式：用代码当「动作语言」**
很多 Agent 用 JSON 描述「调哪个工具、传什么参数」。OpenHands 的 CodeActAgent 让 Agent 直接**写一段 Python/Shell 代码来表达动作**。优势：代码比 JSON 更灵活（能组合多步、用变量、写循环），且模型在训练数据里见过海量代码，表达更准确、更省 token。这是它区别于「工具 JSON 调用」类 Agent 的核心设计。

**4) 沙箱运行时（Docker）是安全边界**
所有代码在隔离容器里跑，宿主机的文件/网络被隔开。这是单 Agent 能「放心让它执行」的前提——即便模型出错或遇注入，破坏半径被限制在沙箱内。学习者要建立的直觉：**给 Agent 代码执行权 = 必须配沙箱，否则等于把 shell 交给会幻觉的模型。**

**5)（可选）Micro-agent 委派**
新版支持把一个子任务派给一个临时的 micro-agent，完成后把结果交回主 Agent。这让它从「纯单 Agent」向「单 Agent + 轻量委派」演进，但主循环仍是单 Agent 驱动，所以多 Agent 维度我们给 weak 而非 present。

## 健康度评审结论（套用 awesome-list 评审模板）
**Selected Tier**：T3 生产级项目——有代码执行沙箱（强外部副作用）、可服务化、处理外部代码/网络、耗算力。

**Verdict**：ready（成熟、SWE-bench 表现强、架构清晰）；但作为「团队级生产开发服务」在**细粒度可观测性、内置 eval 套件、注入防护**上是 risky / 需补强。

**Missing Baseline Components**
| 优先级 | 组件 | 为何重要 | 必做修复 |
|---|---|---|---|
| P1 | 细粒度 observability | 长任务 token/步数/成功率需可控与可优化 | 补动作级 trace 与成本看板 |
| P1 | 内置 eval 套件 | 二次开发难量化「改了提示词后变好变坏」 | 接 SWE-bench 类回归 |
| P2 | 项目台账 / 证据门禁 | 二次开发时难追踪提示词/模型变更 | 二次开发项目自建 PROJECT_LEDGER |
| P2 | 外部输入净化 | Agent 读外部仓库/网页，注入可能进沙箱 | 入库/抓取前做净化 |

**Critical Gaps**
| 优先级 | 缺口 | 为何重要 | 修复 |
|---|---|---|---|
| P2 | 提示注入 / 外部内容防护不足 | 沙箱降半径但未防「毒化指令」 | 对外部读取内容做校验与隔离 |

**Required Next Actions**
1. 若用于团队开发，先建动作级 trace 与成本看板，长任务才可控。
2. 接 SWE-bench 类回归基准，让每次提示词/模型变更可量化。
3. 做二次开发时用项目台账记录每次配置变更。

---

## 对应简历样例（教学样例 · 非真实候选人 · 基于真实项目事实）

> **说明**：以下为课程教学样例，演示「如何把 OpenHands 这样的开源项目，写成一份诚实、可被面试追问的简历条目」。遵循 write-impactful-tech-resume 方法论：项目标题用「领域任务 + 关键约束 + 方案类别」，每条技术回到「需求 → 失败 → 决策 → 机制 → 验证」，并明确标注为**学习 / 二次开发项目**，不编造个人业绩。请学员把自己的真实改造替换其中的「示例」部分。

**项目经历**

**沙箱隔离的自主编码助手（基于 OpenHands 二次开发）** ｜ 学习项目
- 面向研发提效，需要让 Agent 在**有环境反馈、有安全边界**的前提下自主完成修 bug / 写功能，避免纯聊天 LLM「看不见运行结果、裸奔执行命令」的两类失败；基于 OpenHands 的「事件流 + 控制器循环 + Docker 沙箱」重建自主编码链路，支撑可控的自动改码。
- 针对「长任务失忆」痛点，改用事件流作单一事实源，让 Agent 每步基于完整动作/观察历史决策；验证：在同一修 bug 任务上对比「无事件流」与「有事件流」的首次通过率（*示例：学员需填入自己实测的通过 / 失败数*）。
- 工程落地：用 CodeAct 范式让 Agent 以代码表达动作（更省 token、更灵活），将代码执行隔离进 Docker 沙箱作为安全边界，并接入 MCP 工具扩展能力；验证：在自有任务集上统计动作成功率与平均步数（*示例：学员填入自己的统计结果，须注明任务口径*）。

**技术栈（仅本项目真实用到）**：OpenHands（EventStream、Controller、CodeActAgent、Docker 沙箱、MCP）、Python、TypeScript、LLM API 集成、容器化部署。

**反模式自检**
- 开源改造（open-source repackaging）：已显式标注「基于 OpenHands 二次开发 / 学习项目」，并描述实际 delta（事件流用法、沙箱、MCP 扩展），未把框架功能当作个人成果。
- 架构空壳（architecture without a job）：项目标题与开头先讲「谁用、什么任务、什么约束」，而非堆「LLM + Agent + Docker」。
- 孤儿指标：所有数字均标注「示例 / 待学员实测」，未编造基线或提升幅度。

**40 分评分自查（quality-rubric）**
| 维度 | 自评 | 说明 |
|---|---|---|
| Target clarity | 4 | 应用工程 lane，行业 + 任务 + 约束清晰 |
| Relevance | 4 | 最强证据（事件流 / 沙箱 / CodeAct）前置 |
| Ownership | 3 | 学习项目，个人 delta 需学员补全才满 |
| Technical depth | 4 | need → failure → decision → mechanism → validation 完整 |
| Impact | 2 | 量化结果标注为示例，待实测 |
| Metric integrity | 3 | 无孤儿指标，但示例数据未填 |
| Structure | 4 | 用户自建层次，按重要性分配篇幅 |
| Concision | 3 | 尚可更紧凑 |
| Consistency | 4 | 术语 / 时态一致 |
| Interview defensibility | 3 | 机制可辩护；示例数据需能解释 |
| **合计** | **34 / 40** | 强；补个人真实 delta 与实测即可发布 |

> 注：Metric integrity 或 Interview defensibility 若因编造而给 0，即为发布阻断；本样例因坚持「不编造」，故未触发阻断。
