# AutoGen (Microsoft)

## 一、项目全景

AutoGen 是微软开源的**多 Agent 对话框架**，核心思想是"让多个 Agent 通过对话来解决问题"。它最经典的能力是 Group Chat（一群 Agent 轮流发言协作）与 Code Interpreter（让 Agent 写代码并真正执行）。AutoGen Studio 还提供低代码可视化搭建。

> 训练营定位：想理解"多个 Agent 如何靠对话达成一致"，AutoGen 是最系统的参考。它的 `GroupChat` + `UserProxy` 模式是 Hour 5 多 Agent 协作的另一条主线。

- 仓库：`microsoft/autogen` · ★ 42k+ · Python
- 核心卖点：多代理对话、Code Interpreter、human-in-the-loop、AutoGen Studio 低代码

## 二、整体架构

```
   ┌────────────────────────────┐
   │        GroupChat           │  (群聊管理器：决定谁发言)
   └──┬──────┬──────┬───────────┘
      │      │      │
   ┌──▼─┐ ┌──▼─┐ ┌──▼──────┐
   │Assistant│ │Executor│ │UserProxy│
   │ (推理)  │ │(代码执行)│ │(人/反馈)│
   └────────┘ └─────────┘ └─────────┘
```

## 三、目录结构（关键路径）

```
autogen/
├── autogen/
│   ├── agentchat/       # 对话式 Agent（AssistantAgent/UserProxyAgent）
│   ├── code_utils/      # 代码执行沙箱
│   ├── groupchat.py     # 群聊管理器
│   └── agents/          # Agent 基类
├── samples/             # 示例 notebook
└── autogenstudio/       # 低代码前端
```

## 四、核心机制

1. **AssistantAgent**：负责推理与生成（含代码）。
2. **UserProxyAgent**：代表用户或执行环境——既能把消息转给真人，也能自动执行代码并回传结果。
3. **GroupChat**：维护发言顺序，用 `speaker_selection_method` 决定下一轮谁说。
4. **Code Execution**：UserProxy 在本地/容器执行代码，结果回流给对话。

## 五、关键技术

- **对话即编排**：不需要显式 DAG，Agent 通过消息自然推进任务。
- **Human-in-the-loop**：UserProxy 可在关键节点暂停等人确认。
- **代码执行沙箱**：安全地跑 LLM 生成的代码。
- **AutoGen Studio**：拖拽式搭建 Agent 工作流。

## 六、评测与对比

| 维度 | AutoGen | CrewAI |
|---|---|---|
| 编排范式 | 对话驱动 | 角色驱动 |
| 代码执行 | ✅ 内置 | 需接工具 |
| 低代码 | ✅ Studio | partial |

**局限**：对话式编排对"确定性流程"支持弱；群聊轮次多时 token 成本高。

## 七、交付与编排（训练营 runbook）

1. `pip install pyautogen`，设 `OPENAI_API_KEY`。
2. 用 `AssistantAgent` + `UserProxyAgent` 跑一个"写代码并自测"的任务。
3. 加入 `GroupChat`，让 2–3 个角色协作完成分析。
4. （可选）用 AutoGen Studio 可视化搭建同样流程。

## 八、贯穿认知

> 多 Agent 有两种主流编排：**角色分工（CrewAI）** vs **对话协商（AutoGen）**。前者确定性高，后者灵活性高——按任务选范式。

## 九、作业 + 阅读资料

**作业**：用 AutoGen 的 GroupChat 复刻一个"数据分析三人群"（提问者/分析师/审校者），让它基于一份 CSV 产出结论。

- 官方仓库：https://github.com/microsoft/autogen
- 官方文档：https://microsoft.github.io/autogen
