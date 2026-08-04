export interface IndustryProject {
  id: string
  name: string
  industry: string
  repo: string
  repoUrl: string
  stars: number
  architectureType: string
  architectureTags: string[]
  difficulty: string
  languages: string[]
  summary: string
  contentKey: string
}

export const INDUSTRY_PROJECTS: IndustryProject[] = [
  {
    id: 'ragflow',
    name: 'RAGFlow',
    industry: 'RAG',
    repo: 'infiniflow/ragflow',
    repoUrl: 'https://github.com/infiniflow/ragflow',
    stars: 86743,
    architectureType: '深度文档理解 RAG 引擎',
    architectureTags: ['深度文档理解', '模板化分块', 'Agent 编排', 'RAG 引擎'],
    difficulty: '进阶',
    languages: ['Go', 'Python', 'TypeScript'],
    summary: '开源 RAG 引擎：用 DeepDoc 做深度文档解析 + 模板化分块，把「烂 PDF」变干净上下文；最新版本融合 Agent 能力做检索编排。',
    contentKey: 'ragflow'
  },
  {
    id: 'graphrag',
    name: 'GraphRAG',
    industry: 'Graph RAG',
    repo: 'microsoft/graphrag',
    repoUrl: 'https://github.com/microsoft/graphrag',
    stars: 35221,
    architectureType: '图索引 + 社区摘要检索',
    architectureTags: ['实体关系抽取', 'Leiden 社区', 'Local/Global 查询', '图检索'],
    difficulty: '进阶',
    languages: ['Python'],
    summary: '微软开源的图检索增强库：离线抽取实体/关系建知识图谱，用 Leiden 社区发现生成多层摘要，支持 Local（局部）与 Global（全局）两种查询模式。',
    contentKey: 'graphrag'
  },
  {
    id: 'storm',
    name: 'STORM',
    industry: 'Agentic RAG',
    repo: 'stanford-oval/storm',
    repoUrl: 'https://github.com/stanford-oval/storm',
    stars: 30769,
    architectureType: '多智能体调研合成',
    architectureTags: ['大纲规划', '视角引导提问', '引用合成', 'Agentic RAG'],
    difficulty: '进阶',
    languages: ['Python'],
    summary: '斯坦福开源的「智能体调研合成」系统：先规划大纲、再模拟多视角专家访谈、多轮检索沉淀证据笔记，最后带引用生成长篇报告。',
    contentKey: 'storm'
  },
  {
    id: 'openhands',
    name: 'OpenHands',
    industry: '单 Agent',
    repo: 'All-Hands-AI/OpenHands',
    repoUrl: 'https://github.com/All-Hands-AI/OpenHands',
    stars: 83019,
    architectureType: '事件流 + 沙箱编码 Agent',
    architectureTags: ['事件流', 'Docker 沙箱', 'CodeAct', '单 Agent'],
    difficulty: '困难',
    languages: ['TypeScript', 'Python'],
    summary: '全能软件工程 Agent：以「事件流」为单一事实源驱动 Action–Observation 循环，在 Docker 沙箱里写代码、跑测试、提 PR，是单 Agent 架构的标杆实现。',
    contentKey: 'openhands'
  },
  {
    id: 'crewai',
    name: 'CrewAI',
    industry: '多 Agent',
    repo: 'crewAIInc/crewAI',
    repoUrl: 'https://github.com/crewAIInc/crewAI',
    stars: 56586,
    architectureType: '角色扮演多 Agent 框架',
    architectureTags: ['Role-playing', 'Crew', 'Process', '多 Agent'],
    difficulty: '入门',
    languages: ['Python'],
    summary: '轻量多智能体协作框架：用 role/goal/backstory 定义角色，Crew 注册路由、Process 决定协作策略（顺序/分层），最易上手的「多 Agent」教学项目。',
    contentKey: 'crewai'
  },
  {
    id: 'verl',
    name: 'verl',
    industry: 'Agentic RL',
    repo: 'volcengine/verl',
    repoUrl: 'https://github.com/volcengine/verl',
    stars: 22778,
    architectureType: 'RL 后训练 + Agentic Rollout',
    architectureTags: ['HybridFlow', 'PPO/GRPO', 'Ray 分布式', 'Agentic RL'],
    difficulty: '困难',
    languages: ['Python'],
    summary: '字节开源的 RL 后训练框架（HybridFlow）：用 Ray 做分布式训练，支持 PPO/GRPO/ReMax，并原生支持「环境多轮行动」的 agentic rollout，是 Agent 强化学习的训练底座。',
    contentKey: 'verl'
  },
  {
    id: 'smolagents',
    name: 'smolagents',
    industry: 'Agent Harness',
    repo: 'huggingface/smolagents',
    repoUrl: 'https://github.com/huggingface/smolagents',
    stars: 28658,
    architectureType: '代码思考 Agent Harness',
    architectureTags: ['CodeAgent', 'think-in-code', '工具调用', 'Agent Harness'],
    difficulty: '入门',
    languages: ['Python'],
    summary: 'HuggingFace 开源的极简 Agent 执行骨架：CodeAgent 用「代码」而非 JSON 来思考与行动，受控代码执行 + 工具系统是它的关键护栏，是理解 Agent Harness 的最小范本。',
    contentKey: 'smolagents'
  }
]

export const INDUSTRIES = [...new Set(INDUSTRY_PROJECTS.map((p) => p.industry))]
export const ARCH_TYPES = [...new Set(INDUSTRY_PROJECTS.map((p) => p.architectureType))]
