# Agent Atlas · AI Agent 开发训练营 & 简历工坊

一个本地一体化的 AI Agent 学习 + 求职平台：**项目工坊**带你用一周拆解 7 个真实开源 Agent/RAG 项目，**简历工坊**用 AI 从零生成或优化你的简历（导出 DOCX / PDF）。

> 默认大模型为 **DeepSeek**（`deepseek-v4-flash`），开箱即用；也可在界面里一键切换 OpenAI、阿里云百炼或任意 OpenAI 兼容服务。

---

## 功能

### 项目工坊（7 天 Agent 拆解）
基于 [agentops-awesome-list](https://github.com/redmaplewww/agentops-awesome-list) 的框架，对 7 个代表性开源项目做架构拆解讲解：

| 类型 | 项目 |
| --- | --- |
| RAG | RAGFlow、GraphRAG、STORM |
| 单 Agent | OpenHands |
| 多 Agent | CrewAI |
| Agentic RL | verl |
| Agent Harness | smolagents |

每天按「讲解 → 拆解 → 样例简历证据」递进，达标后解锁下一天。

### 简历工坊（两步走）
- **无简历 → 从零生成**：填基本信息，AI 产出结构化简历 JSON（可导出 DOCX / PDF）。
- **有简历 → 优化**：上传/粘贴现有简历，AI 给出改进稿 + 修改点 + 10 维度质量审查评分卡。

---

## 一键启动

需要：Python 3.10+（带 `uvicorn` / `openai` 等依赖）、Node 16+。

```bash
# 1) 安装前端依赖并构建（launcher 直接服务 dist/，无需 Vite 常驻）
npm install
npm run build

# 2) 启动前后端一体化启动器
python launcher.py
```

启动后：

- 前端网站：`http://127.0.0.1:5174`
- 后端 API（内部）：`http://127.0.0.1:8001`
- 关闭窗口或 `Ctrl+C` 时前后端同时停止，无需 Docker，无需开两个终端。

> Windows 也可直接双击 `start.bat`。

---

## 配置大模型

两种方式，二选一：

**方式 A · 界面配置（推荐）**
打开网站右上角「⚙ 模型设置」，填入 API Key 并保存；可点「连接测试」验证可用性。默认：
- Base URL：`https://api.deepseek.com`
- 模型：`deepseek-v4-flash`

**方式 B · 配置文件**
复制示例并填入你的 Key（**切勿把真实 Key 提交到仓库**）：

```bash
cp backend/app/model_config.example.json backend/app/model_config.json
# 编辑 model_config.json，填入 api_key
```

环境变量同样可用（优先级更高）：`OPENAI_API_KEY` / `DASHSCOPE_API_KEY` / `DEEPSEEK_API_KEY`、`OPENAI_BASE_URL`、`OPENAI_MODEL`。

> 密钥只在 FastAPI 服务端读取，不会发送到浏览器。
> 未配置 Key 时，系统降级为确定性结构检查（标记为 fallback），仍可浏览全部内容。

---

## 技术栈

- **前端**：React 18 + Vite + TypeScript
- **后端**：FastAPI + uvicorn，SQLite 存储
- **大模型**：OpenAI 兼容协议（DeepSeek / 通义千问 / OpenAI 等）
- **导出**：`python-docx`（DOCX）、`reportlab`（PDF）

---

## 目录结构

```
agent-career-platform/
├── src/                  # 前端源码（React + Vite + TS）
│   └── content/industry/ # 7 个项目拆解 MD + _archive_15_industry/
├── backend/
│   ├── app/             # FastAPI 应用（main_v2.py 为主入口）
│   │   ├── model_config.json        # 真实配置（已 gitignore，勿提交）
│   │   └── model_config.example.json# 配置模板
│   └── requirements.txt
├── design-system/       # 设计稿资源
├── launcher.py          # 前后端一体化启动器
├── web_server.py        # 前端静态服务 / 反向代理
└── start.bat            # Windows 一键启动
```

> 注：`backend/deepreason_upstream/` 为外部上游参考项目（自带独立 git 仓库），未纳入本仓库。

---

## License

MIT
