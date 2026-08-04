# Browser Use

## 一、项目全景

Browser-Use 是**最易上手的浏览器 Agent**：几行代码就能让 LLM 操作浏览器完成多步任务。它用"计算机视觉 + DOM 解析"双通道理解页面，对动态网页、登录态、反爬都有不错的支持，是"让 Agent 上网"的入门首选。

> 训练营定位：如果你只想快速体验"Agent 操作网页"，Browser-Use 是零门槛起点。它的 `Agent` 类也是理解"感知-规划-执行"循环的最小范本。

- 仓库：`browser-use/browser-use` · ★ 26k+ · Python
- 核心卖点：视觉+DOM 双感知、轻量、易集成、支持主流 LLM

## 二、整体架构

```
   task (自然语言)
         │
         ▼
   ┌─────────────┐
   │   Agent     │
   └──┬──────┬───┘
      │      │
  ┌───▼──┐ ┌─▼──────┐
  │Vision│ │  DOM   │  (双通道感知)
  └───┬──┘ └─┬──────┘
      │      │
      └──┬───┘
         ▼
   ┌─────────────┐
   │  Planner    │  (LLM 决定下一步动作)
   └──────┬──────┘
          │ action (click/type/scroll)
          ▼
      Browser (Playwright)
```

## 三、目录结构（关键路径）

```
browser-use/
├── browser_use/
│   ├── agent/
│   │   ├── service.py    # Agent 主循环
│   │   └── prompts.py
│   ├── browser/
│   │   ├── context.py    # 页面状态
│   │   └── dom.py        # DOM 提取
│   └── dom/              # 视觉+结构处理
└── examples/
```

## 四、核心机制

1. **感知**：截图（视觉）+ 提取 DOM 元素（结构）双通道，把"页面长啥样"喂给 LLM。
2. **规划**：LLM 基于当前页面状态，决定下一步动作（点击/输入/滚动/完成）。
3. **执行**：通过 Playwright 真正操作浏览器。
4. **循环**：每步执行后重新感知，直到任务完成或步数上限。

## 五、关键技术

- **视觉 + DOM 融合**：视觉补 DOM 缺失的语义，DOM 补视觉难定位的坐标。
- **Playwright 驱动**：成熟稳定，支持 headless 与有头。
- **多 LLM 后端**：OpenAI/Claude/DeepSeek 等可换。
- **轻量 API**：`Agent(task=..., llm=...).run()` 即跑。

## 六、评测与对比

| 维度 | Browser-Use | Nexus |
|---|---|---|
| 上手难度 | 极低 | 中 |
| 页面理解 | 视觉+DOM | 图谱 |
| 复杂页面 | 中 | ✅ 强 |

**局限**：纯视觉在密集页面易误点；长任务累积误差。

## 七、交付与编排（训练营 runbook）

1. `pip install browser-use`，装 Playwright 浏览器。
2. 设模型 key，写 `Agent(task="在 Amazon 搜机械键盘并打开评价最高的一款").run()`。
3. 打开 `debug` 日志，看每步的"感知→规划→执行"。
4. 把任务接进你的工作流（如自动填表/采集）。

## 八、贯穿认知

> 浏览器 Agent = **感知（看懂页面）× 规划（决定动作）× 执行（真操作）** 的闭环。感知越准，规划越稳——这是所有 GUI Agent 的通用公式。

## 九、作业 + 阅读资料

**作业**：用 Browser-Use 完成一个你日常的网页操作（如查快递/订提醒），统计它首次成功率与需要的纠正次数。

- 官方仓库：https://github.com/browser-use/browser-use
- 官方文档：https://docs.browser-use.com
