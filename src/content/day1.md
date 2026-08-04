# Agent 基础与 Code 工具实战

> **第 1 小时 · 导学** ｜ 从「什么是 Agent」到「把 Claude Code / Codex 接入 DeepSeek 跑通，并梳理国产可平替的 AI 编程工具」

本节课是七小时的第一小时地基。它不教你调通某一个具体业务，而是给你一套**能写进简历、能用于面试、能指导真实工作的 Agent 思维框架**，并介绍如何安装和使用最火的 AI Coding 工具。

---

## 一、什么是 Agent

### 1.1 先看看身边的 Agent

不同行业里，已经有很多"能自主干活"的产品，它们本质上就是 Agent：

| 场景 | 典型 Agent | 它做了什么 |
|---|---|---|
| 编程开发 | GitHub Copilot、Claude Code、Cursor | 理解需求 → 读代码 → 改多文件 → 跑测试 → 修 bug |
| 科研搜索 | Perplexity、OpenAI Deep Research、Elicit | 拆解问题 → 多轮检索 → 归纳证据 → 生成带引用报告 |
| 客户服务 | Zendesk AI、Intercom Fin、智齿客服 | 理解工单 → 查知识库 / 订单 → 自动回复或升级人工 |
| 销售营销 | Salesforce Einstein、HubSpot AI | 分析线索 → 写邮件 → 安排跟进 → 预测成交概率 |
| 金融分析 | Bloomberg GPT、Kavout、Wind（万得）Alice | 读财报 / 行情 → 拉数据 → 算指标 → 输出研报或风险提示 |
| 医疗健康 | Microsoft Dragon Copilot、腾讯觅影、微医 AI | 听诊对话 → 自动写病历 → 影像辅助诊断 → 智能预问诊 |
| 内容创作 | Jasper、Copy.ai、剪映 AI | 定选题 → 写脚本 → 配画面 / 配音 → 自动剪辑成片 |
| 游戏 NPC | Inworld AI、网易伏羲 | 理解玩家行为 → 生成对话与动作 → 维持世界观一致性 |

它们的共同点是：**不只回答一次，而是围绕目标自主跑完多步流程。**

### 1.2 由此定义 Agent

看完上面的实例，定义就不难理解了：

Agent 能端到端地代替人类完成一个**多步骤任务**，并在此过程中深度融合行业 know-how。它是一个具备**规划、工具调用、记忆、行动、反思**能力的系统。

> 由实例到抽象：什么是 Agent？"给个目标，它自己干到底：定计划、调工具、动手做，边做边看结果、不对就复盘重来。"

### 1.3 我们先看看 Agent 是如何工作的

![Agent 工作流程图](/workflow.svg)

1. **接受任务**：Agent 接收用户的请求或目标，通过提示模板定义角色、可用工具和行为原则。请求越详细，Agent 的表现通常越好。

2. **分析与计划**：Agent 使用 LLM 对请求进行理解和推理，可能将任务分解为多个步骤，并选择合适的策略。规划器会把目标拆解为可执行步骤。

3. **调用工具**：Agent 在决策过程中判断是否需要调用外部工具，如检索知识数据库、运行代码、查询 API 等。典型流程是：任务初始化 → 生成计划 → 选择并调用工具 → 观察结果 → 持续迭代，直到完成目标。

4. **反思和迭代**：复杂任务常需要多次迭代。规划模块可使用反思（Reflection）或批判机制对输出进行评估，并调整下一步计划。

> **记忆不是单独一步，而是贯穿全程**：维护短期与长期记忆发生于每一步——分析与计划时读取上下文、调用工具后写入结果、反思时更新经验。它让 Agent 跨步骤、跨轮次保持连贯，而不是某个串行的「第四步」。

### 1.4 由工作流程，决定了 Agent 的架构

由上面的工作流程就可以看出：Agent 要完成任务，光靠 LLM 不够，它必须围绕自己长出**记忆、工具、规划**这三大模块。下图把"结构"和"流程"画在了一起：

**流程架构图**

![流程架构图](/agent-flow-arch.svg)

图中同时说明了三件事：
1. **结构**：Agent 核心是 LLM + 增强提示，四周连接记忆模块、规划模块和工具。
2. **流向**：用户请求从左侧进入，Agent 与记忆、规划、工具之间反复交互，最终把响应返回给用户。
3. **工作流**：检索记忆 → 结合上下文处理 → 规划并执行 → 把新信息存回记忆。

---

### 1.5 由上可知，Agent 开发的三大核心

Agent 不是简单调 API，真正值得你下功夫的地方只有三个模块：**规划、工具、记忆**。

1. **规划（Plan）**
   把用户目标拆成可执行的步骤，决定先做什么、后做什么、什么时候该反思或回退。没有规划，Agent 只会"一问一答"，完不成多步任务。

2. **工具（Tools）**
   Agent 的"手脚"。搜索、查库、跑代码、调日历、发邮件……工具越多、描述越准，Agent 能做的事就越多。选什么工具、怎么传参、出错怎么办，是工程落地的关键。

3. **记忆（Memory）**
   让 Agent 从"每次重新认识"变成"越用越懂你"。短期记忆保持当前对话上下文，长期记忆沉淀用户偏好、历史结果和任务经验。

这三个模块做好了，再去考虑提示词优化、模型微调才有意义。否则就是给一辆没轮子的车换发动机。

### 1.6 关键认知：Agent 不可 plan

> 传统前后端开发：**可 plan**。改一个 bug，性能一定越来越好，有确定性的解决链路与 ground truth。
> Agent 开发：**不可 plan**。存在明显**跷跷板效应**——你在 A 任务上优化好了，B 任务可能变差。

因此优化顺序很关键：**先从提示词工程把任务做到极致，再考虑模型训练**。提示词和工程都到顶了仍不够，才上模型微调——这是性价比最高的路径。

> 简历可写的一条 bullet：通过上下文工程（工具定义 + 任务拆解 CoT + 可视化输出），将 XX 任务的端到端准确率从 X% 提升至 Y%。

---

## 二、Code 安装步骤

### 2.1 前置准备

1. 安装 Claude Code（需 Node.js 18+ 环境）：
   - **Node.js 18+**：前往 [Node.js 官网](https://nodejs.org/) 下载 LTS 版本直接安装；或用 nvm 一键安装：
     ```bash
     # macOS / Linux
     nvm install 18 && nvm use 18
     ```
     ```powershell
     # Windows（先装 nvm-windows：https://github.com/coreybutler/nvm-windows）
     nvm install 18 && nvm use 18
     ```
   - **Windows 用户还需安装 [Git for Windows](https://git-scm.com/download/win)**。
   - 安装：`npm install -g @anthropic-ai/claude-code`
   - 验证：`claude --version`
2. 注册 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys)，拿到 **API Key**。
3. 确认网络可访问 `https://api.deepseek.com`。

### 2.2 Claude Code 接入 DeepSeek（官方 Anthropic 兼容端点）

> 官方参考文档：[Claude Code 接入 DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/agent_integrations/claude_code/)

DeepSeek 已经做了 Anthropic 格式兼容，只需配置环境变量即可让 Claude Code 指向 DeepSeek：

**Linux / macOS**

```bash
export ANTHROPIC_BASE_URL=https://api.deepseek.com/anthropic
export ANTHROPIC_AUTH_TOKEN=<你的 DeepSeek API Key>
export ANTHROPIC_MODEL=deepseek-chat
export ANTHROPIC_DEFAULT_OPUS_MODEL=deepseek-chat
export ANTHROPIC_DEFAULT_SONNET_MODEL=deepseek-chat
export ANTHROPIC_DEFAULT_HAIKU_MODEL=deepseek-chat
export CLAUDE_CODE_SUBAGENT_MODEL=deepseek-chat
export CLAUDE_CODE_EFFORT_LEVEL=max
```

**Windows（PowerShell）**

```powershell
$env:ANTHROPIC_BASE_URL="https://api.deepseek.com/anthropic"
$env:ANTHROPIC_AUTH_TOKEN="<你的 DeepSeek API Key>"
$env:ANTHROPIC_MODEL="deepseek-chat"
$env:ANTHROPIC_DEFAULT_OPUS_MODEL="deepseek-chat"
$env:ANTHROPIC_DEFAULT_SONNET_MODEL="deepseek-chat"
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL="deepseek-chat"
$env:CLAUDE_CODE_SUBAGENT_MODEL="deepseek-chat"
$env:CLAUDE_CODE_EFFORT_LEVEL="max"
```

配置完成后，进入项目目录启动：

```bash
cd /path/to/my-project
claude
```

> 注意：Claude Code 读取的是 `ANTHROPIC_AUTH_TOKEN`，不是 `ANTHROPIC_API_KEY`。

### 2.3 Codex 接入 DeepSeek（官方 Responses API 兼容）

> 官方参考文档：[Codex 接入 DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/agent_integrations/codex)

Codex 是 OpenAI 官方 CLI，但 DeepSeek 提供了 OpenAI 兼容端点，配好环境变量即可指向 DeepSeek：

**安装**

```bash
npm install -g @openai/codex
```

**配置指向 DeepSeek（Responses API 兼容）**

```bash
export OPENAI_BASE_URL=https://api.deepseek.com/v1
export OPENAI_API_KEY=<你的 DeepSeek API Key>
codex        # 启动后直接对话 / 让它改文件
```

> 提示：Codex 默认走 OpenAI 大模型；换成 DeepSeek 后，复杂工程的「规划 + 多文件改动」能力会弱一些，更适合**轻量代码任务**。重工程交给 Claude Code（见 2.2）。

### 2.4 官方参考文档

- [Claude Code 接入 DeepSeek（DeepSeek 官方）](https://api-docs.deepseek.com/zh-cn/quick_start/agent_integrations/claude_code/)
- [Codex 接入 DeepSeek（DeepSeek 官方）](https://api-docs.deepseek.com/zh-cn/quick_start/agent_integrations/codex)

### 2.5 国产 Code Agent / AI 编程工具平替盘点

直接下载使用：

- [WorkBuddy](https://www.codebuddy.cn/work/)
- [ZCode](https://zcode-ai.com/newdocs/install)
- [CodeGeeX / GLM](https://codegeex.cn/)

---

## 三、课堂任务：一句话生成一个 agent

把下面这个提示词**一键复制**进你的 Code（Claude Code / Codex / WorkBuddy）：

```text
生成一个 DeepResearch 多智能体深度调研系统 agent。
```

然后，把提示词里的「DeepResearch 多智能体深度调研系统」换成你想做的方向，例如：

- 一个能帮我整理每日待办的助手
- 一个代码审查助手
- 一个行业研报分析助手
- 一个销售数据分析助手
- 一个简历初筛助手

**不要自己重写提示词**——直接告诉 Code「我要把它改成 XX 方向的 Agent 提示词」，让 Code 基于上面这个提示词的结构帮你改写。

提示：

- 生成后先读它给出的设计，思考它把什么任务拆给了「规划」、用什么做「工具」、把什么存进了「记忆」——这正是本课讲的**三大核心**。
- 后面的课程里，你会通过在 Code 中不断和它对话，逐步把这个 agent 真正做出来、跑起来、并持续完善。注意：Hour 1 这只是 DeepResearch 的「一句话雏形」，让你先感受 agent 长什么样、三大核心怎么落地；从 Hour 2 起，我们把它升级成真东西——先造 DeepResearch 的检索与知识库基座（RAG），再逐步复刻工具调用、LangGraph 多 Agent、长期记忆与评测交付，最终做成能写进简历的作品。

一句话生成的 agent 大多并不尽如人意，但这就是我们这个工作的壁垒所在。等待生成的过程，我们先来学习下一节课吧。

作者感悟：Agent 并非万能。它更像是一条"流水线 2.0"——过去的流水线，每一个操作都是写死的，来什么输入都按固定动作走；而 Agent 是"被泛化"的流水线：你只给一个目标，它自己决定怎么拆、调什么工具、何时回头重来。泛化让它能应对没见过的任务，也带来了不确定性——这正需要我们用三大核心（规划、工具、记忆）去约束它，也正是这份工作的价值与壁垒所在。

---

### 学习建议：用什么工具

- **学习 / 练习阶段**：直接用 **WorkBuddy**。它是国产、开箱即用、中文友好的 AI 编程工具，最适合边学边练——把上面的课堂任务提示词直接丢进去就能跑，不需要先配环境。
- **真正落地到生产时**：再切换到 **Claude Code / Codex**。当你的 agent 要接自己的业务、调真实 API、做多文件工程化和终端操作时，它们对工具调用、工程交付的支持更完整，也更接近真实工作场景。

一句话：**先用 WorkBuddy 把思路跑通，再用 Claude Code / Codex 把它做成能交付的产品。**

