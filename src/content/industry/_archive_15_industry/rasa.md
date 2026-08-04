# Rasa

## 一、项目全景

Rasa 是**开源对话 AI 平台**，提供 NLU（意图识别 + 实体抽取）与对话管理（Dialogue Policy）两大部分，并支持 WhatsApp/Slack/Web 等多渠道接入。它可以完全私有部署，是替代 Dialogflow 等闭源方案的企业级选择，也是"任务型对话 Agent"的教科书。

> 训练营定位：想理解"传统对话系统 vs LLM Agent"的差异，Rasa 是最佳对照。它的 NLU + Policy 范式，帮你厘清"什么时候该用规则/模型、什么时候该用 LLM"。

- 仓库：`RasaHQ/rasa` · ★ 20k+ · Python
- 核心卖点：NLU + 策略引擎、多渠道、私有部署、企业级

## 二、整体架构

```
   user message
        │
        ▼
   ┌─────────┐
   │  NLU    │  (意图 + 实体)
   └────┬────┘
        │ intent/entities
        ▼
   ┌─────────┐
   │ Policy  │  (对话状态管理，决定下一步)
   └────┬────┘
        │ action
        ▼
   ┌─────────┐
   │ Action  │  (回复 / 调 API / 查库)
   └────┬────┘
        ▼
     bot response
   (渠道：Web/WA/Slack)
```

## 三、目录结构（关键路径）

```
rasa/
├── rasa/
│   ├── nlu/           # 意图/实体模型
│   ├── core/          # 对话策略 (policies)
│   ├── engine/        # 流水线执行
│   └── channels/      # 渠道接入
├── rasa_sdk/          # 自定义 action 服务
└── data/              # nlu.yml / stories.yml / rules.yml
```

## 四、核心机制

1. **NLU Pipeline**：分词 → 特征 → 意图分类 → 实体抽取（DIETClassifier 等）。
2. **Dialogue Policy**：基于 stories/rules 训练策略，决定"当前该说什么/做什么"。
3. **Action Server**：自定义动作（查订单/调接口）跑在独立 `rasa_sdk` 服务。
4. **多渠道**：通过 channel connector 统一接入不同平台。

## 五、关键技术

- **DIET / TED**：Rasa 自研的 NLU 与对话模型，小样本也好用。
- **Rules + Stories**：用声明式数据定义确定性与学习型流。
- **私有部署**：数据不出内网，满足合规。
- **可混合 LLM**：新版本支持把 LLM 作为 policy/response 的一环。

## 六、评测与对比

| 维度 | Rasa | LLM Agent |
|---|---|---|
| 可控性 | ✅ 高 | 中 |
| 私有化 | ✅ | 取决于部署 |
| 泛化 | 中 | ✅ 高 |

**局限**：复杂闲聊弱；维护 stories 有成本；LLM 兴起后"纯规则"场景被压缩。

## 七、交付与编排（训练营 runbook）

1. `pip install rasa`，`rasa init` 建样板项目。
2. 在 `data/nlu.yml` 加意图，在 `stories.yml` 定义流程。
3. `rasa train` 训练，`rasa shell` 测对话。
4. 写个 `actions.py` 调你的业务 API（如查物流）。

## 八、贯穿认知

> 对话系统两条路：**确定性流程（Rasa rules）** 保可控，**LLM 生成**保泛化。生产里往往是"规则兜底 + LLM 增强"的混合体。

## 九、作业 + 阅读资料

**作业**：用 Rasa 搭一个"查订单状态"的任务型 bot，对比纯 LLM 方案在"答非所问率"上的差异。

- 官方仓库：https://github.com/RasaHQ/rasa
- 官方文档：https://rasa.com/docs
