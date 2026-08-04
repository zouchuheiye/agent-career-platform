export type DayStatus = 'open' | 'active' | 'locked' | 'done'

export interface CurriculumDay {
  day: number
  label: string
  title: string
  description: string
  tags: string[]
  icon: string
  status: DayStatus
  lessons: string[]
  checklist: string[]
  deliverable: string
  content?: string
}

export const TECH_TAGS = [
  'RAG', 'LangGraph', 'Agent', 'MCP', 'vLLM', 'LoRA', 'RLHF',
  'Function Calling', 'Vector DB', 'Fine-tuning', 'Eval', 'Multi-Agent',
]

export const CURRICULUM: CurriculumDay[] = [
  {
    day: 1,
    label: 'AGENT FUNDAMENTALS',
    title: 'Agent 基础与 Code 工具实战',
    description: '建立 Agent 的系统化认知：由实例到抽象的定义、工作流程与流程架构图、规划/工具/记忆三大核心，以及「Agent 不可 plan」的关键认知；本节完成 Claude Code / Codex 的 Code 安装步骤，并在课堂任务中用提示词跑通一个最小任务，同时梳理国产可平替的 AI 编程工具。',
    tags: ['Agent', '架构', 'Claude Code', 'DeepSeek'],
    icon: 'agent',
    status: 'done',
    lessons: ['由实例到抽象理解 Agent', '看懂工作流程与流程架构图', '掌握规划/工具/记忆三大核心', 'Code 安装步骤与课堂作业'],
    checklist: ['Agent 定义（由实例到抽象）', '工作流程图 + 流程架构图', '规划/工具/记忆三大核心', 'Agent 不可 plan', '完成 Code 安装步骤', '完成课堂任务：一句话生成 agent'],
    deliverable: 'Agent 认知框架 + DeepSeek 接入验证',
    content: 'day1',
  },
  {
    day: 2,
    label: 'RAG STACK',
    title: 'DeepResearch 检索基座：用 Milvus + BGE 搭 RAG',
    description: '正式进入 DeepResearch：把第 1 小时那句"一句话 agent"做成真东西——用 Milvus + BGE-M3 搭建混合检索 RAG，配合网络检索模块，先造出 DeepResearch 的检索与知识库基座，让研究 Agent 能基于行业资料精确作答、联网抓最新数据。',
    tags: ['RAG', 'Milvus', 'BGE-M3', '向量检索'],
    icon: 'rag',
    status: 'done',
    lessons: ['文档解析与切块', 'Milvus 混合检索（dense+sparse）', '带引用的回答生成', '网络检索模块封装'],
    checklist: ['RAG 知识库搭建', '混合检索跑通', '研究助手 prompt', '课堂任务：换行业资料'],
    deliverable: 'DeepResearch 检索基座（RAG + Web 可问答）',
    content: 'day2',
  },
  {
    day: 3,
    label: 'DECISION CORE',
    title: '工具调用与系统设计决策核心',
    description: '以 DeepResearch 为真实样板，钻进 Agent 引擎舱：吃透 Function Calling 四种模式（单/多择/链式/并行），再站到系统层看三种设计形态（Prompt Chain / React-Reflection / Multi-Agent），并用 Redis 落地短期记忆。',
    tags: ['Function Calling', '工作流', 'Multi-Agent'],
    icon: 'tools',
    status: 'done',
    lessons: ['单→多 Agent 架构升维', 'Function Calling 四种模式', 'Agent 系统设计三形态', 'Redis 短期记忆'],
    checklist: ['FC 四种模式跑通', '三形态选型', 'Redis 记忆实现'],
    deliverable: '基于 DeepResearch 样板、会调工具懂架构的 Agent 决策能力',
    content: 'day3',
  },
  {
    day: 4,
    label: 'LANGGRAPH',
    title: 'LangGraph 编排 + 数据分析双引擎',
    description: '用 LangGraph 把规划/工具/记忆/反思串成可控工作流；并给 Agent 装上 Text-to-SQL 与代码解释器，以 DeepResearch 金融研报研读器为真实架构，让深度调研系统真能查库、能画图。',
    tags: ['LangGraph', 'Text-to-SQL', '代码解释器'],
    icon: 'graph',
    status: 'done',
    lessons: ['LangGraph 四大概念', '条件边/循环/记忆', 'Text-to-SQL 与代码解释器'],
    checklist: ['跑通最小图', '接入工具节点', 'Text-to-SQL 迭代记录'],
    deliverable: 'DeepResearch 金融研报研读器工作流',
    content: 'day4',
  },
  {
    day: 5,
    label: 'MEMORY',
    title: '长期记忆与多 Agent',
    description: '给 Agent 装上记忆：短期上下文、长期档案与图谱链接分层，再用多 Agent 协作（CEO/Researcher/Analyst/Critic）拆解更大的任务，并用"做梦"服务整理记忆。',
    tags: ['Memory', 'Multi-Agent', 'Context'],
    icon: 'memory',
    status: 'done',
    lessons: ['记忆四步流程（结构/写入/管理/读取）', '三种记忆类型（工作/持久/链接）', 'MEM0 四种更新操作', '多 Agent 角色与 DAG 编排', '仿生记忆与做梦服务'],
    checklist: ['记忆模块', '协作示例', '一致性校验'],
    deliverable: '有记忆的多 Agent',
    content: 'day5',
  },
  {
    day: 6,
    label: 'EVAL & SHIP',
    title: '多智能体深度调研系统：集成 · 评测 · 交付',
    description: '用真实开源项目 DeepResearch 当样板，把前 5 小时的规划/工具/记忆/多智能体四大件集成成完整系统：六子智能体协同、LangGraph 状态机、DeepScout 递归溯源，并用 CriticMaster 做对抗式评测（EVAL）、用 Docker + SSE + 检查点交付（SHIP）。',
    tags: ['Multi-Agent', 'LangGraph', 'Eval', 'SSE'],
    icon: 'ship',
    status: 'done',
    lessons: ['DeepResearch 整体架构与六子智能体', 'LangGraph 状态机 + 假设驱动研究', 'DeepScout 递归溯源搜索', 'CriticMaster 对抗式评测（EVAL）', 'Docker + SSE + 检查点交付（SHIP）'],
    checklist: ['六子智能体 DAG', '递归溯源骨架', '对抗式评测 prompt', 'SSE + 检查点', '一键部署 Demo'],
    deliverable: '能评测、能交付的 DeepResearch 式调研系统理解 + 评测卡',
    content: 'day6',
  },
  {
    day: 7,
    label: 'RESUME',
    title: '简历工坊：从项目到 offer 的项目级包装',
    description: '基于真实求职简历诊断，讲清大厂面试官眼里的好简历标准、RAG / agent 两类简历写法（两阶段三模块、组件化是核心，工作流是灵魂），以及场景迁移与面试迭代策略，把七小时沉淀变成能拿面试的简历。',
    tags: ['简历', 'RAG', 'Agent', '面试'],
    icon: 'resume',
    status: 'done',
    lessons: ['好简历标准与打分梯度', 'RAG 简历：两阶段三模块 + 场景迁移', 'Agent 简历：组件化是核心/工作流是灵魂', '面试宝典与复盘迭代'],
    checklist: ['项目 bullets(四件套)', '量化指标', '场景迁移稿', '面试逐字稿', '投递 list'],
    deliverable: '可投递的项目级简历 + 面试宝典',
    content: 'day7',
  },
]
