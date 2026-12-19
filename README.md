# 明识翻译 Zotero 插件（MingSeek for Zotero）

兼容 **Zotero 7 / 8 / 9 / 10 / 11** 的官方明识插件：在 Zotero 内一键**保留原排版精翻 PDF 论文**（译文 / 双语对照），并在右侧边栏直接进行**明识 AI 论文研读对话、PDF 划词追问与一键保存 Zotero 笔记**。

- 官网主页：<https://mingseek.com>
- 适用版本：Zotero `7.0+` ~ `11.*`（`strict_min_version: 6.999`）
- 插件 ID：`zotero@mingseek.com`

---

## 核心功能

### 1. 一键 PDF 原排版精翻
- 在文献列表右键任意论文条目或 PDF 附件 → **明识翻译 (MingSeek)**：
  - **翻译为译文** / **翻译为对照文** / **翻译为译文 + 对照文** / **按默认设置翻译**。
- 支持自定义翻译模型、专业术语表、图表/示意图文字翻译与译完自动打标签（默认 `明识已译`）。
- 翻译完成后自动将 `[明识译文]` / `[明识对照]` PDF 作为子附件挂载到原文献下；中途重启 Zotero 会自动恢复进度轮询。

### 2. 侧边栏「明识 AI 研读」流式对话（v0.2.0 新增）
- 选中任意文献或在 Zotero PDF 阅读器中打开论文，右侧信息栏自动展示「**明识 AI 研读**」面板：
  - **双通道自动切换**：7 天内经明识精翻的论文自动启用「**双语精读**」通道（结合结构化双语块并带页码定位）；未翻译或已过 7 天保留期的任意 PDF 自动启用「**本地全文**」通道（读取 Zotero 本地全文索引与题录摘要），过期时静默无感降级。
  - 内置快捷问题：**3 句话总结** / **拆解方法** / **实验与局限** / **解释选区**。
  - 支持流式输出、随时停止生成、按文献隔离会话记忆与浅色/深色主题自适应。

### 3. PDF 阅读器划词「问明识 AI」& 一键存笔记（v0.2.0 新增）
- 在 Zotero 内置 PDF 阅读器中选中任意段落或公式，点击划词浮窗中的「**问明识 AI**」，即可将选区直接送入右侧栏精准拆解。
- 每条 AI 回答底部支持「**存为笔记**」与「**复制**」，顶部支持「**存整段笔记**」，自动在当前文献下创建带 `明识AI笔记` 标签的 Zotero 子笔记。

---

## 安装与配置

### 安装方式
1. **推荐（Zotero 插件市场）**：在 Zotero 插件市场搜索 **明识翻译** / **MingSeek** 一键安装。
2. **手动安装（GitHub Releases）**：在右侧 [Releases](https://github.com/ytks5123/mingseek-zotero-plugin/releases/latest) 下载最新的 `mingseek-zotero-v*.xpi`（**无需解压**），打开 Zotero → **工具 → 插件** → 右上角齿轮 ⚙ → **从文件安装插件…** 选中 `.xpi` 即可。

### 绑定个人 API 密钥（1 分钟完成）
1. 登录明识网页端 <https://mingseek.com>，进入左下角头像 → **API 密钥与 Zotero**，新建并复制个人密钥（`msk_...`）。
2. 打开 Zotero → **设置 → 明识翻译**，粘贴 API 密钥并点击「**测试连接并刷新模型/术语库**」。
3. 提示连接成功后，即可在文献右键菜单与右侧「明识 AI 研读」面板中直接使用。

---

## 开源范围、计费与隐私披露（Source, Pricing & Privacy）

- **开源状态（Open-source status）**：`Partially open source`
  - 本仓库内的 Zotero 客户端插件完全以 **MIT License** 开源，可自由审计、自行打包和贡献改进。
  - 插件调用的明识云端 PDF 排版翻译与 AI 研读大模型服务（`mingseek.com`）为闭源商业托管服务（SaaS）。
- **计费方式（Payment forms）**：`Freemium` + `Usage-based or credits`
  - 本 Zotero 插件本体完全免费下载与使用。
  - 明识账户提供**每日免费赠送积分**及**每日 10 次免费 AI 研读问答**；超出当日免费额度后，PDF 翻译与额外 AI 问答按页/按次消耗账户积分（AI 问答 10 积分/次），不强制订阅。
- **隐私与数据边界（Privacy）**：
  - 插件**不会**在后台静默上传您的 Zotero 文献库或收集遥测数据。
  - 仅在您手动点击翻译时上传当前选中的 PDF 文件至明识服务端；仅在您主动发送 AI 问答时发送当前论文的题录、本地索引片段与划选文本。

---

## 本地构建与测试

需安装 Node.js 18+ 与 Python 3.9+：

```bash
# 语法与单元测试（含双通道 SSE 流式解析、UTF-8 拆包、410 降级、XSS 防护）
node --check bootstrap.js content/copilot.js content/api.js content/mingseek.js
node --test tests/test_api.mjs tests/test_copilot.mjs

# 打包生成 dist/mingseek-zotero-v<version>.xpi
python3 scripts/build_xpi.py
```

## 反馈与支持
- 问题反馈与功能建议：欢迎提交 [GitHub Issues](https://github.com/ytks5123/mingseek-zotero-plugin/issues)
- 明识官网：<https://mingseek.com>
