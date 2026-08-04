import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Logo, DayIcon } from './icons'
import { CURRICULUM, type CurriculumDay } from './curriculum'
import day1md from './content/day1.md?raw'
import day2md from './content/day2.md?raw'
import day3md from './content/day3.md?raw'
import day4md from './content/day4.md?raw'
import day5md from './content/day5.md?raw'
import day6md from './content/day6.md?raw'
import day7md from './content/day7.md?raw'
import { INDUSTRY_PROJECTS } from './industryProjects'
import { INDUSTRY_CONTENT } from './industryContent'

const DAY_CONTENT: Record<string, string> = { day1: day1md, day2: day2md, day3: day3md, day4: day4md, day5: day5md, day6: day6md, day7: day7md }
const TOTAL = CURRICULUM.length

type View = 'home' | 'day' | 'resume' | 'library'

interface ProjectProfile {
  name: string
  domain: string
  users: string
  stack: string
  ref: string
  createdAt: number
}

const loadProject = (): ProjectProfile | null => {
  try { return JSON.parse(localStorage.getItem('yp_project') || 'null') } catch { return null }
}

export default function BootcampApp() {
  const [view, setView] = useState<View>('home')
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [selectedProject, setSelectedProject] = useState<string | null>(null)
  const [notify, setNotify] = useState('')
  const [project, setProject] = useState<ProjectProfile | null>(loadProject)
  const [modelCfgOpen, setModelCfgOpen] = useState(false)

  const openDay = (day: number) => { setSelectedDay(day); setView('day') }
  const openLibrary = () => { setSelectedProject(null); setView('library') }
  const openProject = (id: string) => { setSelectedProject(id); setView('library') }

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [view, selectedDay, selectedProject])

  return (
    <>
      <Nav view={view} onHome={() => setView('home')} onResume={() => setView('resume')} onLibrary={openLibrary} onOpenModelCfg={() => setModelCfgOpen(true)} />

      {view === 'home' && <Home onOpenDay={openDay} project={project} />}
      {view === 'day' && selectedDay != null && (
        <DayWorkspace day={CURRICULUM.find((d) => d.day === selectedDay)!} project={project} onBack={() => setView('home')} onOpenDay={openDay} />
      )}
      {view === 'resume' && <ResumeWorkshop onBack={() => setView('home')} notify={setNotify} />}
      {view === 'library' && (
        selectedProject ? (
          <ProjectLibraryDetail id={selectedProject} onBack={openLibrary} onHome={() => setView('home')} />
        ) : (
          <ProjectLibrary onOpen={openProject} onBack={() => setView('home')} />
        )
      )}

      <Footer />
      {notify && <Toast msg={notify} onDone={() => setNotify('')} />}
      {modelCfgOpen && <ModelConfigModal onClose={() => setModelCfgOpen(false)} notify={setNotify} />}
    </>
  )
}

/* ---------------- Navigation ---------------- */
function Nav({ view, onHome, onResume, onLibrary, onOpenModelCfg }: any) {
  return (
    <header className="nav">
      <div className="container nav-inner">
        <nav className="nav-links">
          <button className={view === 'home' ? 'active' : ''} onClick={onHome}>训练营</button>
          <button className={view === 'library' ? 'active' : ''} onClick={onLibrary}>项目工坊</button>
          <button className={view === 'resume' ? 'active' : ''} onClick={onResume}>简历工坊</button>
        </nav>
        <button className="nav-cfg" onClick={onOpenModelCfg} title="配置大模型（API Key / 模型）">⚙ 模型设置</button>
      </div>
    </header>
  )
}

/* ---------------- Model config modal ---------------- */
function ModelConfigModal({ onClose, notify }: { onClose: () => void; notify: (s: string) => void }) {
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('https://api.deepseek.com')
  const [model, setModel] = useState('deepseek-v4-flash')
  const [keySet, setKeySet] = useState(false)
  const [busy, setBusy] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const [testState, setTestState] = useState<'idle' | 'busy' | 'ok' | 'fail'>('idle')
  const [testMsg, setTestMsg] = useState('')

  useEffect(() => {
    fetch('/api/config/model', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: any) => {
        setKeySet(!!d.api_key_set)
        if (d.base_url) setBaseUrl(d.base_url)
        if (d.model) setModel(d.model)
        setLastError(d.last_error || null)
      })
      .catch(() => {})
  }, [])

  const preset = (u: string, m: string) => { setBaseUrl(u); setModel(m) }
  const refreshError = async () => {
    try {
      const d = await fetch('/api/config/model', { credentials: 'include' }).then((r) => r.json())
      setLastError(d.last_error || null)
    } catch { /* ignore */ }
  }
  const save = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/config/model', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey, base_url: baseUrl, model }),
      })
      const d = await res.json()
      setKeySet(!!d.api_key_set)
      setApiKey('')
      notify(d.api_key_set ? '大模型已配置，AI 功能已启用' : '已保存（未填 Key，仍走本地降级）')
      await refreshError()
      onClose()
    } catch (e) { notify('保存失败') } finally { setBusy(false) }
  }
  const test = async () => {
    setTestState('busy'); setTestMsg('')
    try {
      const res = await fetch('/api/config/model/test', { method: 'POST', credentials: 'include' })
      const d = await res.json()
      if (d.ok) { setTestState('ok'); setTestMsg(d.detail || '连接成功，模型可用') }
      else { setTestState('fail'); setTestMsg(d.detail || '连接失败') }
      setLastError(d.ok ? null : (d.detail || lastError))
    } catch (e) { setTestState('fail'); setTestMsg('请求异常，请检查后端是否运行') }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>配置大模型</h3>
          <button className="modal-x" onClick={onClose}>✕</button>
        </div>
        <p className="body cfg-hint">本平台所有 AI 能力（简历生成 / 优化 / 教练 / 评审）都走同一个兼容 OpenAI 协议的接口。填入 API Key 后即启用真实大模型，否则自动降级为本地模板。</p>
        <div className="cfg-presets">
          <span>快速选择：</span>
          <button className="btn btn-primary btn-sm" onClick={() => preset('https://api.deepseek.com', 'deepseek-v4-flash')}>DeepSeek（默认）</button>
          <button className="btn btn-ghost btn-sm" onClick={() => preset('https://dashscope.aliyuncs.com/compatible-mode/v1', 'qwen3-max')}>阿里云百炼 (DashScope)</button>
          <button className="btn btn-ghost btn-sm" onClick={() => preset('https://api.openai.com/v1', 'gpt-4o-mini')}>OpenAI</button>
        </div>
        <label className="field"><span>API Key {keySet ? '（已配置，留空则保留）' : ''}</span>
          <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-...（如 DeepSeek / 百炼 / OpenAI Key）" />
        </label>
        <label className="field"><span>Base URL（兼容 OpenAI 协议）</span>
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.deepseek.com" />
        </label>
        <label className="field"><span>模型名</span>
          <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="deepseek-v4-flash" />
        </label>
        <div className="modal-foot">
          <button className="btn btn-ghost btn-sm" onClick={test} disabled={testState === 'busy'}>{testState === 'busy' ? '测试中…' : '连接测试'}</button>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>取消</button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? '保存中…' : '保存并启用'}</button>
        </div>
        {lastError && <p className="cfg-err">⚠ 上次模型调用失败：{lastError}</p>}
        {testMsg && <p className={testState === 'ok' ? 'cfg-ok' : 'cfg-err'}>{testState === 'ok' ? '✓ ' : '⚠ '}{testMsg}</p>}
      </div>
    </div>
  )
}

/* ---------------- Home ---------------- */
function Home({ onOpenDay, project }: { onOpenDay: (d: number) => void; project?: ProjectProfile | null }) {
  return (
    <main>
      <section className="hero">
        <div className="container hero-grid">
          <span className="eyebrow"><span className="dot" />7小时 · 从 0 到 1 开发一个 Agent</span>
          <h1>七小时，带你从 0 到 1<br />开发一个 <span className="grad">Agent</span></h1>
          {project && <div className="hero-personal">正在围绕「{project.name}」做7小时实战</div>}
        </div>
      </section>

      <section className="section container" id="path">
        <div className="section-head">
          <div>
            <span className="eyebrow">YOUR SEVEN HOURS</span>
            <h2>一个 DeepResearch，七次进阶</h2>
            <p>每节课 1 小时：Hour 1 用一句话生成 agent 打地基（练手），Hour 2 起边读 DeepResearch 源码边亲手复刻——从检索基座、工具编排、LangGraph、长期记忆，到评测交付与简历包装，从 0 到 1 做出一个能写进简历、能面试的 Agent。</p>
          </div>
        </div>
        <div className="cards">
          {CURRICULUM.map((d) => (
            <button key={d.day} className="card" onClick={() => onOpenDay(d.day)}>
              <span className="icon-box"><DayIcon name={d.icon} /></span>
              <span className="card-day">HOUR {String(d.day).padStart(2, '0')} · {d.label}</span>
              <h3>{d.title}</h3>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}

/* ---------------- Day workspace ---------------- */
function DayWorkspace({ day, project, onBack, onOpenDay }: { day: CurriculumDay; project?: ProjectProfile | null; onBack: () => void; onOpenDay: (d: number) => void }) {
  const md = day.content ? DAY_CONTENT[day.content] : undefined
  return (
    <main className="container">
      <div className="stack">
        <button className="back-btn" onClick={onBack}>← 返回训练营</button>
        {project && (
          <aside className="panel profile-aside">
            <span className="overline">你的项目 · {project.name}</span>
            <div className="pa-row"><span>场景</span><strong>{project.domain}</strong></div>
            <div className="pa-row"><span>用户</span><strong>{project.users}</strong></div>
            <div className="pa-row"><span>技术栈</span><strong>{project.stack}</strong></div>
            <p className="pa-note">选好项目后，这里会显示按课程拆解的适配建议。</p>
          </aside>
        )}
        <section className="panel">
          <span className="overline">HOUR {String(day.day).padStart(2, '0')} · {day.label}</span>
          <h2>{day.title}</h2>
          <p className="body">{day.description}</p>
        </section>
        {md ? (
          <DayContent md={md} />
        ) : (
          <section className="panel">
            <span className="overline">LEARNING OBJECTIVES</span>
            <h2 style={{ fontSize: 20 }}>本节学习目标</h2>
            <div className="lesson-list">
              {day.lessons.map((x, i) => (
                <div className="row" key={x}>
                  <span className="num">{String(i + 1).padStart(2, '0')}</span>
                  <span><strong>{x}</strong><small>原理 + 动手实践</small></span>
                  <button>阅读 →</button>
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="day-nav">
          {day.day > 1 && (
            <button className="btn btn-ghost btn-sm" onClick={() => onOpenDay(day.day - 1)}>← 上一小时</button>
          )}
          <span className="day-nav-label">HOUR {String(day.day).padStart(2, '0')} / {String(TOTAL).padStart(2, '0')}</span>
          {day.day < TOTAL && (
            <button className="btn btn-primary btn-sm" onClick={() => onOpenDay(day.day + 1)}>下一小时 →</button>
          )}
        </div>
      </div>
    </main>
  )
}

/* ---------------- Day learning content (accordion) ---------------- */
function splitByH2(md: string) {
  const lines = md.split('\n')
  const introLines: string[] = []
  const sections: { title: string; content: string }[] = []
  let current: { title: string; lines: string[] } | null = null
  let reachedH2 = false
  for (const line of lines) {
    if (line.startsWith('## ')) {
      reachedH2 = true
      if (current) sections.push({ title: current.title, content: current.lines.join('\n').trim() })
      current = { title: line.replace(/^##\s+/, ''), lines: [] }
    } else {
      if (!reachedH2) introLines.push(line)
      else if (current) current.lines.push(line)
    }
  }
  if (current) sections.push({ title: current.title, content: current.lines.join('\n').trim() })
  return { intro: introLines.join('\n').trim(), sections }
}

function CodeBlock({ node, children, ...props }: any) {
  const ref = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState(false)
  const onCopy = () => {
    const text = ref.current?.textContent || ''
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => {})
  }
  return (
    <div className="code-block">
      <button className="copy-btn" onClick={onCopy} type="button">{copied ? '已复制' : '复制'}</button>
      <pre ref={ref} {...props}>{children}</pre>
    </div>
  )
}

function DayContent({ md }: { md: string }) {
  const { intro, sections } = splitByH2(md)
  const scrollTo = (id: string) =>
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)

  return (
    <div className="learn-layout">
      <aside className="panel toc">
        <span className="overline">目录</span>
        <nav>
          {intro && <a className="toc-l2" onClick={() => scrollTo('intro')}>导学</a>}
          {sections.map((s, i) => (
            <a key={i} className="toc-l2" onClick={() => scrollTo('sec-' + i)}>{s.title}</a>
          ))}
        </nav>
      </aside>
      <div className="md-stack">
          {intro && (
          <div className="panel md-body" id="intro">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ pre: CodeBlock }}>{intro}</ReactMarkdown>
          </div>
        )}
        {sections.map((s, i) => (
          <div className="panel md-body" id={'sec-' + i} key={i}>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ pre: CodeBlock }}>{'## ' + s.title + '\n\n' + s.content}</ReactMarkdown>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Industry project library (cards only, no header) ---------------- */
const fmtStars = (n: number) => (n >= 1000 ? (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + 'k' : String(n))
const diffClass = (d: string) => (d === '入门' ? 'easy' : d === '进阶' ? 'mid' : 'hard')

function ProjectLibrary({ onOpen, onBack }: { onOpen: (id: string) => void; onBack: () => void }) {
  return (
    <main className="container">
      <div className="stack">
        <button className="back-btn" onClick={onBack}>← 返回训练营</button>
        <div className="lib-intro">
          <span className="eyebrow"><span className="dot" />架构拆解 · AgentOps 基线对照</span>
          <h2 className="lib-title">项目工坊：7 个标杆项目的「拆解 + 简历」</h2>
          <p className="lib-sub">按 RAG 三类（RAG / Graph RAG / Agentic RAG）与 Agent 四类（单 Agent / 多 Agent / Agentic RL / Agent Harness）各选一个标杆项目，用 AgentOps 完整基线 8 维度拆解讲清，并配一份「基于真实项目事实」的样例简历。</p>
        </div>
        <div className="lib-grid">
          {INDUSTRY_PROJECTS.map((p) => (
            <div key={p.id} className="lib-card" role="button" tabIndex={0}
                 onClick={() => onOpen(p.id)}
                 onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(p.id) } }}>
              <div className="lib-card-top">
                <span className="lib-industry">{p.industry}</span>
                <span className="lib-stars">★ {fmtStars(p.stars)}</span>
              </div>
              <h3>{p.name}</h3>
              <p className="lib-summary">{p.summary}</p>
              <div className="lib-tags">
                {p.architectureTags.slice(0, 4).map((t) => <span className="chip sm" key={t}>{t}</span>)}
              </div>
              <div className="lib-meta">
                <span className={'lib-diff ' + diffClass(p.difficulty)}>{p.difficulty}</span>
                <a className="lib-repo" href={p.repoUrl} target="_blank" rel="noreferrer"
                   onClick={(e) => e.stopPropagation()}>{p.repo} ↗</a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}

function ProjectLibraryDetail({ id, onBack, onHome }: { id: string; onBack: () => void; onHome: () => void }) {
  const p = INDUSTRY_PROJECTS.find((x) => x.id === id)
  const md = INDUSTRY_CONTENT[id]
  if (!p || !md) return null
  return (
    <main className="container">
      <div className="stack">
        <div className="lib-detail-head">
          <div className="lib-detail-nav">
            <button className="back-btn" onClick={onBack}>← 返回项目工坊</button>
            <button className="back-btn" onClick={onHome}>← 返回训练营</button>
          </div>
          <div className="panel lib-detail-meta">
            <span className="lib-industry">{p.industry}</span>
            <h2>{p.name}</h2>
            <p className="lib-summary">{p.summary}</p>
            <div className="lib-tags">
              {p.architectureTags.map((t) => <span className="chip" key={t}>{t}</span>)}
            </div>
            <div className="lib-detail-links">
              <a className="btn btn-primary btn-sm" href={p.repoUrl} target="_blank" rel="noreferrer">查看源码 ↗</a>
              <span className="lib-stars">★ {fmtStars(p.stars)}</span>
              <span className={'lib-diff ' + diffClass(p.difficulty)}>{p.difficulty}</span>
              <span className="lib-repo">{p.languages.join(' · ')}</span>
            </div>
          </div>
        </div>
        <DayContent md={md} />
      </div>
    </main>
  )
}

/* ---------------- Resume workshop (coaching-enabled) ---------------- */

// 教练方法论内容（移植自 GitHub skill: write-impactful-tech-resume）
const RESUME_LANES = [
  { key: 'app', label: '应用 / 产品 Agent 工程', hint: '突出用户工作流、任务完成、可靠检索与工具调用、路由失败、评测、兜底、安全、延迟与交付。' },
  { key: 'infra', label: 'Agent 基础设施 / 平台工程', hint: '突出运行时/平台瓶颈、状态/调度/DAG/检查点/权限/工具/部署边界、一致性与恢复权衡、下游采用。' },
  { key: 'algo', label: '算法 / 研究', hint: '突出方法贡献、现有方法失败、数据集与评测设计、可信基线、消融、模型行为与可复现。' },
]

const RUBRIC_DIMS = [
  { key: 'target', label: '目标清晰度', en: 'Target clarity' },
  { key: 'relevance', label: '岗位相关性', en: 'Relevance' },
  { key: 'ownership', label: '个人归属', en: 'Ownership' },
  { key: 'depth', label: '技术深度', en: 'Technical depth' },
  { key: 'impact', label: '项目影响', en: 'Impact' },
  { key: 'metric', label: '指标完整性', en: 'Metric integrity' },
  { key: 'structure', label: '结构质量', en: 'Structure' },
  { key: 'concise', label: '简洁度', en: 'Concision' },
  { key: 'consistency', label: '前后一致', en: 'Consistency' },
  { key: 'interview', label: '面试可辩护', en: 'Interview defensibility' },
]

const ANTI_PATTERNS: { id: string; cat: string; sev: string; text: string }[] = [
  { id: 'm1', cat: '指标', sev: 'Blocker', text: '"提升 80%" 无指标定义、无基线、无单位、无测量条件' },
  { id: 'm2', cat: '指标', sev: 'High', text: '百分比前后数值对不上（before/after 算术矛盾）' },
  { id: 'm3', cat: '指标', sev: 'High', text: '团队 / 组织成果全部归因到一个人' },
  { id: 'm4', cat: '指标', sev: 'Medium', text: '研究集准确率被当作生产业务影响' },
  { id: 'm5', cat: '指标', sev: 'High', text: '用根本不可用的工具当 0 基线，显得刻意' },
  { id: 'o1', cat: '归属', sev: 'Blocker', text: '实习/初级/课程项目用"主导/独立负责/总体架构"无边界' },
  { id: 'o2', cat: '归属', sev: 'High', text: '数周从零造多个复杂系统、一人跨多领域 ownership' },
  { id: 't1', cat: '模板/来源', sev: 'Medium', text: '项目间句式、结构、结果雷同（克隆）' },
  { id: 't2', cat: '模板/来源', sev: 'High', text: '公开课 / 开源项目改名当自研生产系统' },
  { id: 't3', cat: '模板/来源', sev: 'Medium', text: '沿用旧简历章节顺序，只是改词（遗产框架锁死）' },
  { id: 's1', cat: '技术通胀', sev: 'High', text: '"精通" 宽泛语言/框架/云，无项目深度证据' },
  { id: 's2', cat: '技术通胀', sev: 'Medium', text: '技能只出现在技能栏，无任何项目佐证' },
  { id: 's3', cat: '技术通胀', sev: 'High', text: '短期经验声称多领域专家级深度' },
  { id: 'p1', cat: '生产深度', sev: 'High', text: '项目开头只列 Multi-Agent/RAG，无用户/任务/需求' },
  { id: 'p2', cat: '生产深度', sev: 'Medium', text: '只写功能，无测试/部署/监控/成本/失败处理' },
  { id: 'p3', cat: '生产深度', sev: 'High', text: '一堆时髦词(RAG/Agent/MCP)无参数、无取舍、无评测' },
  { id: 'g1', cat: '目标错配', sev: 'Medium', text: '目标岗位与实际证据职能不符（错配非造假）' },
  { id: 'g2', cat: '目标错配', sev: 'Medium', text: '转型期把总经验当目标专项经验' },
]

type ProjItem = {
  id: number; title: string; task: string; need: string; constraint: string
  decision: string; mechanism: string; validation: string; ownership: string
}
const emptyProj = (id: number): ProjItem => ({ id, title: '', task: '', need: '', constraint: '', decision: '', mechanism: '', validation: '', ownership: '' })

function buildLocalDraft(role: string, name: string, contact: string, lane: string, projects: ProjItem[]): string {
  const who = [name.trim(), contact.trim()].filter(Boolean).join(' · ') || '（请填写姓名 / 联系方式）'
  const b: string[] = []
  b.push(`# ${role.trim() || '技术简历'} · 项目级简历草稿`)
  b.push('')
  b.push('> 由教练式简历工坊生成骨架。请基于你的真实证据逐条补全，重点补齐「任务 + 需求 + 决策 + 机制 + 验证」与量化指标。不要照搬模板句式。')
  b.push('')
  b.push('## 个人信息')
  b.push(`- 姓名 / 联系方式：${who}`)
  b.push(`- 求职意向：${role.trim() || '（必填）'}`)
  b.push(`- 主攻方向：${RESUME_LANES.find((l) => l.key === lane)?.label || '（在上方选择 应用/基建/算法 lane）'}`)
  b.push('')
  const filled = projects.filter((p) => p.title.trim())
  b.push('## 项目经历')
  if (filled.length === 0) {
    b.push('- （在「项目证据」区录入至少一个项目，骨架会自动出现在这里）')
  }
  filled.forEach((p, i) => {
    b.push('')
    b.push(`### 项目${i + 1} · ${p.title.trim()}`)
    if (p.task.trim()) b.push(`- 用户与任务：${p.task.trim()}`)
    if (p.need.trim()) b.push(`- 未满足需求：${p.need.trim()}`)
    if (p.constraint.trim()) b.push(`- 关键约束：${p.constraint.trim()}`)
    if (p.decision.trim()) b.push(`- 你的决策：${p.decision.trim()}`)
    if (p.mechanism.trim()) b.push(`- 机制：${p.mechanism.trim()}`)
    if (p.validation.trim()) b.push(`- 验证 / 指标：${p.validation.trim()}`)
    if (p.ownership.trim()) b.push(`- 归属边界：${p.ownership.trim()}`)
  })
  b.push('')
  b.push('## 技能')
  b.push('（仅列入选项目中真正用过的、能解释决策的技术）')
  b.push('')
  b.push('## 面试准备')
  b.push('- 2 分钟自我介绍逐字稿：')
  b.push('- 每个项目介绍逐字稿：')
  b.push('- 投递 list：')
  return b.join('\n')
}

function contentToMd(c: any): string {
  if (!c) return ''
  const b: string[] = []
  b.push(`# ${c.headline || '技术简历'}`)
  b.push('')
  if (c.summary) b.push(String(c.summary))
  b.push('')
  b.push('## 项目经历')
  ;(c.project_bullets || []).forEach((x: any) => b.push(`- ${typeof x === 'string' ? x : x.text}`))
  b.push('')
  if (Array.isArray(c.missing_facts) && c.missing_facts.length) {
    b.push('## 待补充事实')
    c.missing_facts.forEach((f: string) => b.push(`- [待补充] ${f}`))
    b.push('')
  }
  if (Array.isArray(c.risk_flags) && c.risk_flags.length) {
    b.push('## 风险提示')
    c.risk_flags.forEach((r: string) => b.push(`- ⚠️ ${r}`))
    b.push('')
  }
  return b.join('\n')
}

function downloadMd(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

async function downloadBlob(url: string, filename: string, body?: any) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error('导出失败 ' + res.status)
  const blob = await res.blob()
  const u = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = u
  a.download = filename
  a.click()
  URL.revokeObjectURL(u)
}

function AntiPatternCheck() {
  const groups = ANTI_PATTERNS.reduce<Record<string, typeof ANTI_PATTERNS>>((acc, x) => {
    ;(acc[x.cat] ||= []).push(x)
    return acc
  }, {})
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const hits = ANTI_PATTERNS.filter((x) => checked[x.id])
  return (
    <div className="coach-block">
      <h4>反模式自检清单 <span className="coach-count">{hits.length} 项命中</span></h4>
      <p className="coach-note">对照你写好的简历逐条打勾。命中项不代表造假，而是需要补充事实或收敛措辞的风险信号（移植自 skill 的 anti-patterns 审查规则）。</p>
      {Object.entries(groups).map(([cat, items]) => (
        <div key={cat} className="ap-group">
          <div className="ap-cat">{cat}</div>
          {items.map((x) => (
            <label key={x.id} className={'ap-item sev-' + x.sev.toLowerCase()}>
              <input type="checkbox" checked={!!checked[x.id]} onChange={(e) => setChecked((s) => ({ ...s, [x.id]: e.target.checked }))} />
              <span className={'ap-sev sev-' + x.sev.toLowerCase()}>{x.sev}</span>
              <span>{x.text}</span>
            </label>
          ))}
        </div>
      ))}
      {hits.some((x) => x.sev === 'Blocker') && (
        <div className="ap-warn">⛔ 存在 Blocker 级信号（指标无来源 / 归属夸大且无边界），投递前必须澄清或删除。</div>
      )}
    </div>
  )
}

function QualityRubric() {
  const [scores, setScores] = useState<Record<string, number>>({})
  const total = RUBRIC_DIMS.reduce((s, d) => s + (scores[d.key] || 0), 0)
  const blocker = (scores['metric'] || 0) === 0 || (scores['interview'] || 0) === 0
  const band = total >= 34 ? { t: '强（可直接定稿微调）', c: 'good' } : total >= 27 ? { t: '可信但不均衡（补定位/证据/压缩）', c: 'mid' } : total >= 19 ? { t: '偏职责化 / 通用（用证据账重搭）', c: 'warn' } : { t: '不可靠 / 目标不清（先重建事实与结构）', c: 'bad' }
  return (
    <div className="coach-block">
      <h4>40 分质量评分卡 <span className="coach-count">{total} / 40</span></h4>
      <p className="coach-note">每维度 0–4 分自打分。指标完整性 或 面试可辩护 = 0 时，即使总分高也是发布阻断项（移植自 skill 的 quality-rubric）。</p>
      <div className="rubric-grid">
        {RUBRIC_DIMS.map((d) => (
          <div key={d.key} className="rubric-row">
            <div className="rubric-label">{d.label}<span className="rubric-en">{d.en}</span></div>
            <div className="rubric-scale">
              {[0, 1, 2, 3, 4].map((n) => (
                <button key={n} className={'rubric-dot' + ((scores[d.key] || 0) === n ? ' on' : '')} onClick={() => setScores((s) => ({ ...s, [d.key]: n }))}>{n}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={'rubric-band ' + band.c}>总分 {total}/40 · {band.t}{blocker && ' · ⛔ 阻断项'}</div>
    </div>
  )
}

function NarrativeCoach() {
  return (
    <div className="coach-block">
      <h4>叙事与文风教练</h4>
      <p className="coach-note">把"架构罗列"改成"任务驱动的论证链"。以下原则移植自 skill 的 project-narrative 与 reconstruction-and-voice。</p>
      <div className="lane-grid">
        {RESUME_LANES.map((l) => (
          <div key={l.key} className="lane-card">
            <div className="lane-title">{l.label}</div>
            <div className="lane-hint">{l.hint}</div>
          </div>
        ))}
      </div>
      <div className="coach-sub">项目开头脚手架（一次只填真实信息）</div>
      <pre className="coach-pre">[用户/任务] 面向 [user] 的 [task]，需要 [source/data] 满足 [约束]；因 [旧方案失败]，构建 [方案类别] 支撑 [决策/结果]。</pre>
      <div className="coach-sub">论证链（每段都要回到需求）</div>
      <pre className="coach-pre">具体需求 → 观测到的失败 → 个人决策 → 机制 → 验证</pre>
      <div className="coach-sub">模型化文风信号（出现即重写）</div>
      <ul className="coach-list">
        <li>每个项目用相同小标题 / 相同句式 / 相同 bullet 长度</li>
        <li>抽象名词堆叠：体系、能力、场景、链路、闭环、赋能，无具体指代</li>
        <li>关键词缝合：框架名成串出现却不解释任何决策</li>
        <li>每个项目都是完美"问题-方案-结果"闭环，无失败 / 取舍 / 不确定性</li>
        <li>你无法用大白话向面试官解释的句子</li>
      </ul>
    </div>
  )
}

function mdToContent(md: string, fallbackHeadline: string) {
  const lines = md.split('\n')
  let headline = fallbackHeadline || '技术简历'
  const bullets: string[] = []
  let summary = ''
  let inBullet = false
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) { inBullet = false; continue }
    if (line.startsWith('# ')) { headline = line.slice(2).trim(); continue }
    if (line.startsWith('## ')) { inBullet = false; continue }
    if (line.startsWith('- ') || line.startsWith('* ')) { bullets.push(line.slice(2).trim()); inBullet = true; continue }
    if (inBullet) { bullets[bullets.length - 1] += ' ' + line; continue }
    if (!summary) summary = line
  }
  return { headline, summary, project_bullets: bullets.map((t) => ({ text: t })) }
}

function buildSimpleDraft(role: string, name: string, contact: string, experience: string, highlights: string): string {
  const who = [name.trim(), contact.trim()].filter(Boolean).join(' · ') || '（姓名 / 联系方式）'
  const b: string[] = []
  b.push(`# ${role.trim() || '技术简历'}`)
  b.push('')
  b.push('> 本地离线骨架，请基于真实经历逐条补全并量化。不要编造指标。')
  b.push('')
  b.push('## 个人信息')
  b.push(`- 姓名 / 联系方式：${who}`)
  b.push(`- 求职意向：${role.trim() || '（必填）'}`)
  if (experience.trim()) b.push(`- 经验：${experience.trim()}`)
  b.push('')
  const lines = highlights.split('\n').map((s) => s.trim()).filter(Boolean)
  b.push('## 项目 / 经历')
  if (lines.length === 0) b.push('- （在上方「关键经历 / 成就」里写几条真实事项）')
  lines.forEach((l) => b.push(`- ${l}`))
  b.push('')
  b.push('## 技能')
  b.push('（只写真正用过的、能讲清决策的技术）')
  return b.join('\n')
}

function ResumeWorkshop({ onBack, notify }: { onBack: () => void; notify: (s: string) => void }) {
  const [tab, setTab] = useState<'create' | 'optimize'>('create')
  const [busy, setBusy] = useState(false)

  // —— Tab 1：从零生成（无简历） ——
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [role, setRole] = useState('')
  const [experience, setExperience] = useState('')
  const [highlights, setHighlights] = useState('')
  const [gen, setGen] = useState('')

  const genLocal = () => {
    if (!role.trim()) { notify('请先填写目标岗位'); return }
    setGen(buildSimpleDraft(role, name, contact, experience, highlights))
    notify('已生成离线骨架，可继续润色')
  }
  const genAI = async () => {
    if (!role.trim()) { notify('请先填写目标岗位'); return }
    setBusy(true)
    try {
      const projects = highlights.split('\n').map((s) => s.trim()).filter(Boolean).map((t) => ({ title: '', description: t }))
      const res = await fetch('/api/resume/public/draft', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target_role: role, experience, city: '', projects }) })
      const data = await res.json()
      if (!res.ok || data.model_mode === 'fallback' || !data.content) {
        setGen(buildSimpleDraft(role, name, contact, experience, highlights))
        notify('模型暂不可用，已用本地骨架')
      } else {
        setGen(contentToMd(data.content))
        notify('AI 已生成草稿，请逐条核验事实')
      }
    } catch (e) {
      setGen(buildSimpleDraft(role, name, contact, experience, highlights))
      notify('网络异常，已用本地骨架')
    } finally { setBusy(false) }
  }

  // —— Tab 2：优化已有简历（有简历） ——
  const [existing, setExisting] = useState('')
  const [optRole, setOptRole] = useState('')
  const [improved, setImproved] = useState('')
  const [modifications, setModifications] = useState<any[]>([])
  const [review, setReview] = useState<any>(null)

  const runOptimize = async () => {
    if (!existing.trim()) { notify('请先粘贴现有简历'); return }
    setBusy(true)
    try {
      const res = await fetch('/api/resume/public/optimize', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resume_text: existing, target_role: optRole || 'AI 应用工程师' }) })
      const data = await res.json()
      if (!res.ok) { notify('优化请求失败'); return }
      setImproved(data.improved_resume || existing)
      setModifications(data.modifications || [])
      setReview(data.review || null)
      notify(data.model_mode === 'fallback' ? '模型不可用，已原样返回并附 40 分自评' : 'AI 已优化简历并给出修改与审查意见')
    } catch (e) { notify('优化请求失败') } finally { setBusy(false) }
  }

  const exportFile = async (fmt: 'docx' | 'pdf', md: string, headline: string) => {
    try {
      await downloadBlob(`/api/resume/public/export?format=${fmt}`, `resume.${fmt}`, { content: mdToContent(md, headline) })
      notify(`已导出 ${fmt.toUpperCase()}`)
    } catch (e) { notify('导出失败（可能缺少服务端依赖或模型）') }
  }

  return (
    <main className="container">
      <div className="stack">
        <button className="back-btn" onClick={onBack}>← 返回训练营</button>
        <section className="panel">
          <span className="overline">RESUME WORKSHOP · 简化版</span>
          <h2>简历工坊：没有简历也能生成，有简历帮你改</h2>
          <p className="body">两种用法：① 没有简历 —— 填几个要点，AI 从 0 到 1 生成一份可导出 DOCX / PDF 的简历文档；② 已有简历 —— 粘贴进来，经过 AI-resume-assistant 教练函数，给出「优化后的简历 + 修改点 + 审查意见」。</p>
        </section>

        <div className="rw-tabs">
          <button className={'rw-tab' + (tab === 'create' ? ' on' : '')} onClick={() => setTab('create')}>① 从零生成（无简历）</button>
          <button className={'rw-tab' + (tab === 'optimize' ? ' on' : '')} onClick={() => setTab('optimize')}>② 优化已有简历（有简历）</button>
        </div>

        {tab === 'create' && (
          <section className="panel">
            <span className="overline">从零生成</span>
            <h2 style={{ fontSize: 20, marginBottom: 12 }}>填要点，AI 帮你成稿</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
              <label className="field"><span>目标岗位（必填）</span><input value={role} onChange={(e) => setRole(e.target.value)} placeholder="例如：AI 应用工程师" /></label>
              <div style={{ display: 'flex', gap: 12 }}>
                <label className="field" style={{ flex: 1 }}><span>姓名（选填）</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="张三" /></label>
                <label className="field" style={{ flex: 1 }}><span>联系方式（选填）</span><input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="邮箱 / 电话" /></label>
              </div>
              <label className="field"><span>经验年限（选填）</span><input value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="例如：1-3 年" /></label>
              <label className="field"><span>关键经历 / 成就（每行一条，越具体越好）</span>
                <textarea value={highlights} onChange={(e) => setHighlights(e.target.value)} placeholder={'用一句话写下你做过的事，例如：\n搭建 RAG 问答机器人，把客服平均响应从 5 分钟降到 30 秒\n用 LangGraph 编排多步检索，准确率从 60% 提到 82%'} style={{ minHeight: 120 }} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
              <button className="btn btn-primary" onClick={genAI} disabled={busy}>{busy ? '生成中…' : 'AI 生成简历'}</button>
              <button className="btn btn-ghost" onClick={genLocal} disabled={busy}>本地骨架（离线）</button>
            </div>
            <p className="body" style={{ marginTop: 10, fontSize: 13, color: 'var(--muted)' }}>生成与导出能力参考开源项目 <a href="https://github.com/jonbrown66/openResume" target="_blank" rel="noreferrer">openResume</a> 与 <a href="https://github.com/xiaonige/resume-copilot" target="_blank" rel="noreferrer">Resume Copilot</a>（均支持 AI 从 0 到 1 生成、DOCX/PDF 导出、修改前后差异）。</p>
            {gen && (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', gap: 10, margin: '10px 0', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(gen).then(() => notify('已复制')).catch(() => notify('复制失败'))}>复制</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => downloadMd('resume-draft.md', gen)}>下载 .md</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => exportFile('docx', gen, role)} disabled={busy}>导出 DOCX</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => exportFile('pdf', gen, role)} disabled={busy}>导出 PDF</button>
                </div>
                <textarea value={gen} onChange={(e) => setGen(e.target.value)} style={{ width: '100%', minHeight: 340, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, lineHeight: 1.6, padding: 14, borderRadius: 10, border: '1px solid var(--line)', background: '#fbfdff', color: 'var(--ink)' }} />
              </div>
            )}
          </section>
        )}

        {tab === 'optimize' && (
          <section className="panel">
            <span className="overline">优化已有简历 · 经 AI-resume-assistant</span>
            <h2 style={{ fontSize: 20, marginBottom: 12 }}>粘贴简历，AI 改 + 审</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
              <label className="field"><span>目标岗位（选填）</span><input value={optRole} onChange={(e) => setOptRole(e.target.value)} placeholder="例如：AI 应用工程师" /></label>
              <label className="field"><span>现有简历（直接粘贴全文）</span>
                <textarea value={existing} onChange={(e) => setExisting(e.target.value)} placeholder="把现有简历文本粘贴到这里…" style={{ minHeight: 180 }} />
              </label>
            </div>
            <div style={{ marginTop: 14 }}>
              <button className="btn btn-primary" onClick={runOptimize} disabled={busy}>{busy ? '处理中…' : 'AI 优化 + 审查'}</button>
            </div>

            {improved && (
              <div style={{ marginTop: 18 }}>
                <h3 style={{ fontSize: 17, marginBottom: 8 }}>优化后的简历</h3>
                <div style={{ display: 'flex', gap: 10, margin: '8px 0', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(improved).then(() => notify('已复制')).catch(() => notify('复制失败'))}>复制</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => downloadMd('resume-improved.md', improved)}>下载 .md</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => exportFile('docx', improved, optRole)} disabled={busy}>导出 DOCX</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => exportFile('pdf', improved, optRole)} disabled={busy}>导出 PDF</button>
                </div>
                <textarea value={improved} onChange={(e) => setImproved(e.target.value)} style={{ width: '100%', minHeight: 300, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, lineHeight: 1.6, padding: 14, borderRadius: 10, border: '1px solid var(--line)', background: '#fbfdff', color: 'var(--ink)' }} />
              </div>
            )}

            {modifications.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h3 style={{ fontSize: 17, marginBottom: 8 }}>修改点（原句 → 改为）</h3>
                <div className="rw-modlist">
                  {modifications.map((m, i) => (
                    <div key={i} className="rw-mod">
                      <div className="rw-mod-before"><span>原句</span>{m.before || '（无）'}</div>
                      <div className="rw-mod-after"><span>改为</span>{m.after || '（无）'}</div>
                      {m.reason && <div className="rw-mod-reason">{m.reason}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {review && (
              <div className="review-box" style={{ marginTop: 18 }}>
                <div className="review-head">审查意见 · 总分 {review.total_score ?? '-'}{review.blocker ? ' · ⛔ 阻断' : ''}{review.model_mode === 'fallback' ? ' · 本地自评' : ''}</div>
                <div className="review-dims">
                  {Object.entries(review.dimensions || {}).map(([k, v]: any) => (
                    <div key={k} className="review-dim"><span>{k}</span><strong>{v?.score ?? '-'}</strong><em>{v?.actionable_fix || ''}</em></div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

/* ---------------- Footer + toast ---------------- */
function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <span className="brand">
          <span className="brand-mark"><Logo /></span>
          <span>
            <span className="brand-name">7小时 Agent 开发训练营</span>
            <span className="brand-sub">AGENT BOOTCAMP</span>
          </span>
        </span>
        <small>© {new Date().getFullYear()} 7小时 Agent 开发训练营 · Agent 实战与简历成长平台</small>
      </div>
    </footer>
  )
}

function Toast({ msg, onDone }: { msg: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2600); return () => clearTimeout(t) }, [])
  return <div style={{ position: 'fixed', bottom: 28, left: '50%', transform: 'translateX(-50%)', background: '#0f1f33', color: '#fff', padding: '12px 20px', borderRadius: 12, fontWeight: 700, fontSize: 14, boxShadow: 'var(--shadow-lg)', zIndex: 60 }}>{msg}</div>
}
