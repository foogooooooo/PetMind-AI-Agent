# PROJECT BOARD — PetMind · 宠物灵魂摄影师
> 最后更新：💻 Developer @ 2026-02-22
> 项目阶段：**开发阶段进行中** 🔄 | 当前：CameraView 组件已完成

---

## ✅ 已完成阶段

| 阶段 | 执行角色 | 完成时间 | 产出文件 |
|---|---|---|---|
| 系统架构升级 | AI 架构师 | 2026-02-21 | `CLAUDE.md`, `.claude/prompts/*.md` |
| 需求分析与立项 | 👑 PM | 2026-02-21 | `PRD.md`（v1.0）|
| UI/UX 设计 | 🎨 Designer | 2026-02-21 | `DESIGN_SPEC.md`（v1.1，含 §6 体感优化）|
| AI 工程（实时模式）| 🤖 AI Engineer | 2026-02-21 | `AI_SPEC.md`（v1.0）+ `src/` 全部 AI 模块 |
| **战略转型：快照模式** | 👑 PM + 🎨 Designer + 🤖 AI Engineer | 2026-02-21 | `PRD.md`（v2.0）+ `DESIGN_SPEC.md`（v2.0）+ `AI_SPEC.md`（v2.0）|
| **PDA 人格分发算法** | 👑 PM + 🤖 AI Engineer + ✍️ Copywriter（联合会议）| 2026-02-21 | `AI_SPEC.md §15`（PDA 完整实现）+ `src/constants/visionPrompts.js`（v2.0 schema 同步）|
| **视界逻辑规则锁定** | 👑 PM（最终裁定）+ 🤖 AI Engineer + ✍️ Copywriter | 2026-02-21 | `AI_SPEC.md §16`（Viewport Logic Rule）+ `visionPrompts.js`（is_human_visible）|
| **文案工程（C-01～C-07）** | ✍️ Copywriter | 2026-02-21 | `COPY_SPEC.md` + `src/constants/promptConfig.js` + `src/constants/uiCopy.js` |

---

## 🔄 当前阶段

- **执行角色**：💻 Developer
- **任务目标**：`/dev` 全栈开发（DEV-01～DEV-18）
- **进度**：`CameraView.tsx` 已完成（Phase 1 交付），待老板确认后继续后续任务

---

## ⚠️ 阻塞日志

| 类型 | 描述 | 建议处理 |
|---|---|---|
| 新增服务文件待编写 | v2.0 架构新增 3 个服务（`compositionService.js`、`snapshotService.js`、`monologueService.js`、`audioService.js`），目前仅在 `AI_SPEC.md` 中定义接口，尚未编写实现代码 | 召唤 `/dev` 时一并实现，或现在召唤 `/ai` 追加产出 |
| 音效素材未采购 | `DESIGN_SPEC.md §3.1` 推荐了 Mixkit.co 音效，但实际素材文件尚未下载放入 `public/sounds/` | `/dev` 阶段前需老板或 Dev 自行从 Mixkit.co 下载两个音效：快门声 + 气泡弹出声 |

---

## ⏳ 待启动任务清单

### ✍️ 阶段三B：Prompt 文案工程（召唤 `/copy`，立即可启动）

> ⚠️ v2.0 独白风格调整：Step 2 LLM 生成 3 条独白候选（毒舌版/感性版/搞笑版），文案师需相应调整 Few-shot 示例风格。

| 任务编号 | 任务描述 | 优先级 | 预期产出 |
|---|---|---|---|
| C-01 | 设计猫的人格 System Prompt（高冷傲娇毒舌风，约束字数/禁忌内容）| P0 | `src/constants/promptConfig.js` |
| C-02 | 设计狗的人格 System Prompt（热情憨厚戏精风）| P0 | `src/constants/promptConfig.js` |
| C-03 | 为 10 个情绪标签 × 猫/狗 各写至少 3 条 Few-shot 示例独白（共 60 条，需体现 3 种风格差异）| P0 | `src/constants/promptConfig.js` |
| C-04 | 设计神锐评 System Prompt（第三视角旁白，犀利幽默，20-40字）| P1 | `src/constants/promptConfig.js` |
| C-05 | 编写离线兜底独白库（10情绪 × 猫/狗 = 20组 × 3条 = 60条）| P0 | `src/constants/promptConfig.js` `OFFLINE_FALLBACK` 字段 |
| C-06 | 编写 UI 引导文案（构图辅助提示、离线状态、错误状态、首次引导等）| P0 | `src/constants/uiCopy.js` |
| C-07 | 输出 COPY_SPEC.md（Dev 调用说明 + 全量独白展示 + 内容安全边界）| P0 | `COPY_SPEC.md` |

---

### 💻 阶段四：全栈开发（召唤 `/dev`，需 Copy 完成后启动）

| 任务编号 | 任务描述 | 优先级 | 依赖 |
|---|---|---|---|
| DEV-01 | 初始化 Vite PWA 项目脚手架 + 配置 `.env.example` + Web App Manifest + Service Worker | P0 | — |
| DEV-02 | 实现全局设计 Token（CSS 变量，基于 DESIGN_SPEC §1）| P0 | ✅ |
| DEV-03 | 开发取景器构图辅助页（CompositionScreen，含 ViewfinderGuide 4状态色、ShutterButton、构图提示文案）| P0 | DESIGN_SPEC §2.1 ✅ |
| DEV-04 | 集成 localDetectionService + compositionService（本地 AI 构图辅助）| P0 | AI_SPEC §2~§3 ✅ |
| DEV-05 | 集成 cameraService（2048px 截帧）+ networkService | P0 | AI_SPEC §4 ✅ |
| DEV-06 | 开发 audioService（快门声 + 气泡弹出声，Web Audio API，iOS 解锁）| P0 | DESIGN_SPEC §3 ✅ |
| DEV-07 | 开发 ReadingRitualOverlay（Phase 0 闪光 + Phase 1 暗房显影 + Phase 2 双向扫描 + Phase 3 打字机）| P0 | DESIGN_SPEC §2.6 ✅ |
| DEV-08 | 开发 SlotMachineEmoji（Emoji 轮盘减速动画）+ GhostBubble + TypewriterBubble | P0 | DESIGN_SPEC §2.6 ✅ |
| DEV-09 | 集成 snapshotService（两步云端调用编排 + visionService Step1 + monologueService Step2）| P0 | AI_SPEC §5~§7 ✅ / C-03~C-05 |
| DEV-10 | 集成 promptConfig（引入独白配置，实现离线降级逻辑）| P0 | C-05/06 |
| DEV-11 | 开发成果展示页（ResultScreen，含独白气泡静态定位、BottomActionBar 保存/分享）| P0 | DESIGN_SPEC §2.7 ✅ |
| DEV-12 | 开发独白气泡组件（MonologueBubble standard/roast/offline，含 Bounding Box 定位）| P0 | DESIGN_SPEC §2.2 ✅ |
| DEV-13 | 开发所有 UI 状态组件（ErrorToast / QualityWarningBanner / PermissionSheet / OnlineStatusPill）| P0 | DESIGN_SPEC §2.4~2.5 ✅ |
| DEV-14 | 开发照片上传识别模块（UploadDropZone + 走相同仪式流程）| P0 | AI_SPEC §4 ✅ |
| DEV-15 | 开发 Canvas 合成海报 + Web Share API + 下载保存（ShareCanvas）| P1 | DESIGN_SPEC §4.2 ✅ |
| DEV-16 | 端到端联调（构图辅助 → 快门 → 仪式 → 成果展示 → 保存分享 全流程）| P0 | DEV-01~14 |
| DEV-17 | PWA 完善（Add to Home Screen 引导，iOS 手动引导 vs Android 自动提示）| P0 | DEV-01 |
| DEV-18 | 开发多实体气泡布局 + 神锐评 UI（震屏动画 + 🔥 气泡）| P1 | C-04 / DESIGN_SPEC §4.1 ✅ |

---

## 📦 工件清单 (Artifact Manifest)

| 文件 | 产出角色 | 状态 | 版本 |
|---|---|---|---|
| `CLAUDE.md` | 架构师 | ✅ | v1.0 |
| `.claude/prompts/pm.md` | 架构师 | ✅ | v1.0 |
| `.claude/prompts/designer.md` | 架构师 | ✅ | v1.0 |
| `.claude/prompts/ai_engineer.md` | 架构师 | ✅ | v1.0 |
| `.claude/prompts/copywriter.md` | 架构师 | ✅ | v1.0 |
| `.claude/prompts/developer.md` | 架构师 | ✅ | v1.0 |
| `PRD.md` | 👑 PM | ✅ | **v2.0（快照模式）** |
| `DESIGN_SPEC.md` | 🎨 Designer | ✅ | **v2.0（快照模式）** |
| `AI_SPEC.md` | 🤖 AI Engineer | ✅ | **v2.0（快照模式）** |
| `src/services/localDetectionService.js` | 🤖 AI Engineer | ✅ | v1.0（职责：构图辅助推理）|
| `src/services/frameSelectionService.js` | 🤖 AI Engineer | ⚠️ 已废弃 | v1.0（保留作历史参考）|
| `src/services/cameraService.js` | 🤖 AI Engineer | ✅ 待更新 | v1.0（需 Dev 更新 2048px 参数）|
| `src/services/visionService.js` | 🤖 AI Engineer | ✅ 待更新 | v1.0（需 Dev 更新 Step1 Prompt + high detail）|
| `src/services/llmFallbackService.js` | 🤖 AI Engineer | ⚠️ 已被替代 | v1.0（由 monologueService 替代）|
| `src/services/networkService.js` | 🤖 AI Engineer | ✅ | v1.0 |
| `src/services/throttleService.js` | 🤖 AI Engineer | ✅ 待简化 | v1.0（需 Dev 简化为快照冷却）|
| `src/utils/boundingBoxUtils.js` | 🤖 AI Engineer | ✅ | v1.0 |
| `src/constants/visionPrompts.js` | 🤖 AI Engineer | ✅ | **v2.0**（Step1 schema：+visual_traits，-monologue；任务列表更新为 5 步）|
| `src/services/compositionService.js` | 🤖 AI Engineer / Dev | ⏳ 接口已定义 | 待 Dev 实现 |
| `src/services/snapshotService.js` | 🤖 AI Engineer / Dev | ⏳ 接口已定义 | 待 Dev 实现 |
| `src/services/monologueService.js` | 🤖 AI Engineer / Dev | ⏳ 接口已定义 | 待 Dev 实现 |
| `src/services/audioService.js` | 🎨 Designer / Dev | ⏳ 规范已定义 | 待 Dev 实现 |
| `src/services/personalityService.js` | 🤖 AI Engineer / Dev | ⏳ 接口已定义（AI_SPEC §15）| 待 Dev 实现 PDA 核心逻辑 |
| `COPY_SPEC.md` | ✍️ Copywriter | ✅ | v1.0（17人格规格 + 调用说明 + 安全边界）|
| `src/constants/promptConfig.js` | ✍️ Copywriter | ✅ | v1.0（17人格电击咒语 + 视界规则 + 120条Few-shot + 60条离线兜底）|
| `src/constants/uiCopy.js` | ✍️ Copywriter | ✅ | v1.0（取景器/仪式/结果/错误/权限/PWA/上传 全套文案）|
| `public/sounds/shutter.mp3` | Dev（素材）| ⏳ 待从 Mixkit.co 下载 | — |
| `public/sounds/pop.mp3` | Dev（素材）| ⏳ 待从 Mixkit.co 下载 | — |
| `src/components/Camera/CameraView.tsx` | 💻 Developer | ✅ | v1.0（自包含相机组件，onCapture prop）|
| `src/` 完整前端代码 | 💻 Developer | 🔄 进行中 | — |

---

## 📌 关键决策记录（含 v2.0 新决策）

| 决策项 | 结论 | 理由 |
|---|---|---|
| 目标平台 | Mobile PWA（iOS Safari 15+ / Android Chrome 90+）| 快速上线，无需过审 |
| **核心交互模式（v2.0）** | **极简快照模式**（构图辅助 → 手动快门 → 读心仪式 → 静态成果）| 云端 API 5~7s 物理延迟无法做到流畅实时体验，转为仪式化等待反而提升价值感 |
| **云端调用架构（v2.0）** | **两步调用**（Step 1 Vision 情绪分析 + Step 2 LLM 独白生成）| 各司其职，精度更高；Step 2 可轻量化降低成本 |
| **图片质量（v2.0）** | **2048px + high detail + quality 0.90**（原 1024px + low detail）| 快照模式每次都是精心构图的好照片，值得高精度分析；用户拍张数少，成本可控 |
| **读心仪式（v2.0）** | **7秒弹性仪式**（闪光 → 显影 → 扫描 → 打字机 → Reveal）| 将 API 延迟转化为"揭秘仪式感"，用户期待而非等待 |
| **听觉反馈（v2.0）** | **P0 必须实现**（快门声 + 气泡弹出声，Web Audio API）| 快门声是操作确认的关键感知锚点，气泡声是揭秘的情绪高潮 |
| 摄像头类型 | 前置 + 后置均支持 | 满足单独拍宠和人宠同框两类场景 |
| 本地模型 | TF.js COCO-SSD lite_mobilenet_v2（~5.2MB）| 原生支持 cat/dog，iOS 15+ 兼容，WebGL GPU 加速 |
| 本地推理频率 | 主线程 setInterval 100ms（10fps）| iOS Safari 15 无 OffscreenCanvas，主线程为最优兼容方案 |
| 神锐评定位 | P1 功能，架构已预留（contrast_detected 字段 + scene_commentary）| 避免 P1 改架构 |
| 多目标识别 | 双实体 P1，三实体以上 P2 | 气泡碰撞排版复杂度随目标数量指数增长 |
| 品牌主色 | Deep Indigo #5E4AE3 | 现代感强，与宠物 App 惯用暖色形成记忆差异 |
| **成本优化（v2.0 vs v1.0）** | **约节省 70~80%**（每日调用次数大幅减少）| 用户主动触发比自动截帧频率低得多，即使单次成本因 high detail 升高，总成本仍降低 |
| **人格分发算法 PDA（v2.0 新增）** | **三层决策**：品种 → voice_preset（模糊匹配）→ visual_traits → style_modifiers → 对比矩阵 → 反差萌模式 | 解决品种矩阵僵化问题；通用人格兜底（流浪哲人/元气市民）；反差萌将冲突转化为分享亮点 |
| **Step 1 JSON Schema v2.0** | **新增 visual_traits**（gaze/posture/expression_quality 各 6-7 枚举值），**移除 monologue**（由 Step 2 独立生成）| AI_SPEC §9.3 + visionPrompts.js 已同步；PDA 依赖 visual_traits 进行人格调度 |
