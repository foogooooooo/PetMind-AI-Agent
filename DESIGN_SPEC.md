# DESIGN SPEC — PetMind · 宠物灵魂摄影师
> 版本：v2.0 | 作者：👤 员工 | 日期：2026-02-21
> **架构转型**：极简快照模式（Snapshot Mode）
> **核心变更**：彻底废弃实时气泡追踪 → 构图辅助 + 7秒读心仪式 + 静态成果展示
> 覆盖任务：D-01 ~ D-09 完整重写，新增 Audio Feedback、Reading Ritual、Result View

---

## 1. 设计系统 (Design Tokens)

### 1.1 色彩系统

```css
:root {
  /* ── 品牌主色：深紫蓝（"看穿宠物内心"的神秘感）── */
  --color-primary:        #5E4AE3;
  --color-primary-light:  #8B7FEE;
  --color-primary-dark:   #3D2FBF;
  --color-primary-10:     rgba(94, 74, 227, 0.10);
  --color-primary-30:     rgba(94, 74, 227, 0.30);

  /* ── 辅助暖色：珊瑚橙（宠物的温度与活力）── */
  --color-accent:         #FF6B6B;
  --color-accent-light:   #FF9A9A;
  --color-accent-dark:    #E84848;

  /* ── 神锐评专用渐变（热烈、震撼）── */
  --color-roast-from:     #FF3860;
  --color-roast-to:       #FF8C42;
  --gradient-roast:       linear-gradient(135deg, #FF3860 0%, #FF8C42 100%);
  --shadow-roast:         0 4px 24px rgba(255, 56, 96, 0.45);

  /* ── 语义色 ── */
  --color-success:        #00B894;
  --color-warning:        #FDCB6E;
  --color-error:          #E17055;
  --color-info:           #74B9FF;

  /* ── 中性色 ── */
  --color-bg:             #FFFFFF;
  --color-surface:        #F7F7FB;
  --color-border:         #EBEBF0;

  /* ── 文字色 ── */
  --color-text-primary:   #1A1A2E;
  --color-text-secondary: #5A5A78;
  --color-text-inverse:   #FFFFFF;
  --color-text-hint:      #AAAABC;

  /* ── 摄像头界面专用（暗色体系）── */
  --color-camera-bg:      #0A0A1A;
  --color-camera-overlay: rgba(10, 10, 26, 0.40);
  --color-viewfinder:     rgba(255, 255, 255, 0.50);

  /* ── 气泡色 ── */
  --color-bubble-bg:      rgba(255, 255, 255, 0.96);
  --color-bubble-border:  rgba(0, 0, 0, 0.06);
  --color-bubble-text:    #1A1A2E;
  --shadow-bubble:        0 4px 20px rgba(0, 0, 0, 0.16), 0 1px 4px rgba(0, 0, 0, 0.08);

  /* ── 离线模式 ── */
  --color-offline-bg:     rgba(90, 90, 120, 0.90);
  --color-offline-text:   #FFFFFF;

  /* ── v2.0 新增：构图辅助取景框状态色 ── */
  --color-vf-no-pet:      rgba(255, 255, 255, 0.35);   /* 无宠物：暗淡白 */
  --color-vf-warning:     rgba(253, 203, 110, 0.85);   /* 太小/局部：警告黄 */
  --color-vf-ready:       rgba(0, 184, 148, 0.90);     /* 就绪：成功绿 */
  --glow-vf-warning:      0 0 16px rgba(253, 203, 110, 0.40);
  --glow-vf-ready:        0 0 20px rgba(0, 184, 148, 0.55), 0 0 40px rgba(0, 184, 148, 0.25);
  --glow-vf-ready-strong: 0 0 30px rgba(0, 184, 148, 0.80), 0 0 60px rgba(0, 184, 148, 0.40);
}
```

### 1.2 字体层级

字体栈（按优先级）：
```css
font-family: "PingFang SC", "Noto Sans SC", "Helvetica Neue", "Arial", sans-serif;
```

| 层级 | CSS Class | 字号 | 字重 | 行高 | 字间距 | 使用场景 |
|---|---|---|---|---|---|---|
| Display | `.text-display` | 20px | 700 | 1.4 | -0.3px | 独白气泡正文 |
| Title L | `.text-title-l` | 18px | 600 | 1.35 | -0.2px | 弹窗标题、神锐评文字 |
| Title M | `.text-title-m` | 16px | 600 | 1.35 | -0.1px | 卡片标题、按钮文字 |
| Body | `.text-body` | 15px | 400 | 1.5 | 0px | 正文说明、Toast 内容 |
| Caption | `.text-caption` | 13px | 400 | 1.4 | 0.1px | 辅助标注、构图提示文案 |
| Micro | `.text-micro` | 11px | 500 | 1.3 | 0.3px | 角标文字（"神锐评"）|

### 1.3 间距系统

4px 为基础单位，所有间距必须是 4 的倍数：

| Token | 值 | CSS 变量 |
|---|---|---|
| space-1 | 4px | `--space-1` |
| space-2 | 8px | `--space-2` |
| space-3 | 12px | `--space-3` |
| space-4 | 16px | `--space-4` |
| space-5 | 20px | `--space-5` |
| space-6 | 24px | `--space-6` |
| space-8 | 32px | `--space-8` |
| space-10 | 40px | `--space-10` |
| space-12 | 48px | `--space-12` |

### 1.4 圆角系统

| Token | 值 | CSS 变量 | 使用场景 |
|---|---|---|---|
| radius-sm | 8px | `--radius-sm` | 小按钮、Tag、Badge |
| radius-md | 12px | `--radius-md` | Toast、弹窗内卡片 |
| radius-lg | 20px | `--radius-lg` | 独白气泡、底部 Sheet |
| radius-xl | 28px | `--radius-xl` | 权限弹窗、大卡片 |
| radius-pill | 999px | `--radius-pill` | 胶囊按钮、文案标签 |

### 1.5 阴影系统

| Token | 值 | 使用场景 |
|---|---|---|
| `--shadow-xs` | `0 1px 3px rgba(0,0,0,0.10)` | 轻量控件 |
| `--shadow-md` | `0 4px 12px rgba(0,0,0,0.12)` | 工具栏浮层 |
| `--shadow-bubble` | `0 4px 20px rgba(0,0,0,0.16), 0 1px 4px rgba(0,0,0,0.08)` | 独白气泡 |
| `--shadow-roast` | `0 4px 24px rgba(255,56,96,0.45)` | 神锐评气泡 |
| `--shadow-modal` | `0 -4px 32px rgba(0,0,0,0.20)` | 底部弹层 |

---

## 2. 核心页面规范

### 2.1 取景器构图辅助页（Composition View）— v2.0 全新设计

> **设计重心转移**：本页已彻底废弃"实时识别触发 + 气泡实时追踪"交互模式。
> 本地 AI 模型的唯一职责是帮助用户**构图**——以取景框颜色引导宠物入镜。
> 取景框变绿 → 用户按下快门 → 进入读心仪式（见 §2.6）。

#### 布局结构（组件树）

```
<CompositionScreen>
  ├── <CameraPreview>                  // 全屏摄像头实时流（position: fixed, inset: 0）
  │
  ├── <TopBar>                         // 半透明浮层顶部工具栏
  │     ├── <AppLogo>                  // "PetMind" / "宠物灵魂摄影师" Logo，白色 SVG
  │     ├── <CameraFlipButton>         // 切换前/后置摄像头（44×44px）
  │     └── <OnlineStatusPill>         // 仅离线时显示（📴 离线模式）
  │
  ├── <ViewfinderGuide>                // 构图辅助取景框（中央定位，状态色实时响应）
  │     └── <CompositionHintLabel>    // 取景框正下方引导文案
  │
  └── <BottomBar>                      // 底部操作栏（半透明浮层）
        ├── <UploadButton>             // 左侧：从相册选图（48×48px）
        ├── <ShutterButton>            // 中央：快门按钮（80×80px，主操作）
        └── <PlaceholderSpace>         // 右侧：对称占位（44×44px，P2 预留）
```

#### 构图辅助取景框（ViewfinderGuide）状态规格

取景框边框颜色实时反映本地模型的构图判断，是用户构图的核心视觉反馈：

| 构图状态 | 触发条件（本地模型）| 边框颜色 | Glow 效果 | 快门状态 | 提示文案 |
|---|---|---|---|---|---|
| `vf_no_pet` | 未检测到宠物 | `--color-vf-no-pet`（白色半透明）| 无 | disabled | "把宠物对准框框~" |
| `vf_too_small` | 检测到但面积 < 8% | `--color-vf-warning`（黄色）| `--glow-vf-warning` | disabled | "再靠近一点点 ↗" |
| `vf_partial` | 头部超出取景框边界 | `--color-vf-warning`（黄色）| `--glow-vf-warning` | disabled | "让 TA 的头完整入镜" |
| `vf_ready` | 面积 ≥ 8% 且头部完整 | `--color-vf-ready`（绿色）| `--glow-vf-ready`（脉冲）| **active** | "✓ 完美！按下快门" |

**取景框尺寸与基础规格**：

| 属性 | 值 |
|---|---|
| 宽度 | 屏幕宽度 × 0.85 |
| 高度 | 屏幕高度 × 0.58 |
| 圆角 | 20px |
| 边框 | `3px solid [状态色]` |
| 四角 L 形标记 | 各边长 28px，线宽 3px，颜色同边框 |
| 垂直位置 | 屏幕垂直方向 40% 处（偏上，给 BottomBar 留空间）|
| 状态过渡时长 | 350ms ease-in-out |

**`vf_ready` 专属脉冲动画**：

```css
@keyframes vf-ready-pulse {
  0%, 100% { box-shadow: var(--glow-vf-ready); }
  50%       { box-shadow: var(--glow-vf-ready-strong); }
}
/* 持续：1.4s，ease-in-out，infinite */
```

#### 提示文案标签（CompositionHintLabel）

| 属性 | 值 |
|---|---|
| 位置 | ViewfinderGuide 正下方 12px，水平居中 |
| 背景 | `rgba(10,10,26,0.60)` 胶囊形，padding: 6px 14px，圆角 999px |
| 字号 | `text-caption`（13px/400），白色 |
| `vf_ready` 颜色 | 文字色改为浅绿 `rgba(0,230,180,0.95)` |
| 状态过渡 | 文案 crossfade 200ms |

#### 快门按钮（ShutterButton）

快照模式核心操作，视觉语言参考经典相机快门（外圈 + 内核双层设计）：

| 状态 | 视觉规格 |
|---|---|
| `disabled` | 外圈：白色圆环 80px（2px stroke，opacity 0.35）；内核：灰色实心圆 60px，opacity 0.35 |
| `active`（`vf_ready`）| 外圈：白色圆环 80px（2.5px stroke，opacity 0.90）；内核：白色实心圆 60px；脉冲动画 |
| `pressed`（按下瞬间）| 内核缩至 52px（80ms），随即触发白色全屏闪光，进入仪式 |
| `cooldown`（仪式后 3s）| 外圈灰色，内核灰色，内核中心显示倒计时数字（`text-caption`，白色）|

**`active` 脉冲动画**：

```css
@keyframes shutter-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 255, 255, 0.70); }
  50%       { box-shadow: 0 0 0 14px rgba(255, 255, 255, 0.00); }
}
/* 持续：1.6s，ease-in-out，infinite */
```

**按下触发：白色全屏闪光动画**：

```css
@keyframes shutter-flash {
  0%   { opacity: 0; }
  12%  { opacity: 1; }   /* 白色峰值：此刻执行 captureFrame() */
  100% { opacity: 0; }   /* 渐退，进入暗色仪式 overlay */
}
/* 白色 div，position: fixed，inset: 0，z-index: 9999；持续：300ms */
```

---

### 2.2 独白气泡组件

> v2.0 变更说明：气泡设计与 v1.1 完全一致。唯一区别：**气泡仅在成果展示页静态显示**，不再实时追踪宠物位置。

#### A. 标准独白气泡（普通情绪）

**视觉规格**：

| 属性 | 值 |
|---|---|
| 背景 | `rgba(255, 255, 255, 0.96)` |
| 边框 | `1px solid rgba(0,0,0,0.06)` |
| 圆角 | `--radius-lg`（20px）|
| 阴影 | `--shadow-bubble` |
| 内边距 | 上下 12px，左右 16px |
| 最大宽度 | 屏幕宽度 × 0.68 |
| 最小宽度 | 100px |
| 气泡尾巴 | SVG 三角形，12×8px，颜色同背景色，描边同边框色 |

**气泡尾巴方向规则**（基于 Vision API 返回的 bounding_box）：

```
if (box.x + box.width / 2 < 0.5) {
  tailPosition = "bottom-left"   // 宠物在左半边 → 尾巴左下，气泡向右展开
} else {
  tailPosition = "bottom-right"  // 宠物在右半边 → 尾巴右下，气泡向左展开
}
```

**内容排布**：

```
[情绪 Emoji 20px]  [独白文字 text-display 20px/700]
                   [最多 2 行，超出截断 + "..."     ]
                   [右下角：📴 离线标识（仅离线时）  ]
```

**情绪 Emoji 映射表**：

| 情绪标签 | 猫 Emoji | 狗 Emoji |
|---|---|---|
| happy | 😸 | 🐶 |
| hungry | 😋 | 😋 |
| sleepy | 😴 | 😴 |
| curious | 🧐 | 🧐 |
| angry | 😾 | 😤 |
| scared | 😱 | 😱 |
| contempt | 😒 | 😒 |
| playful | 🎮 | 🎾 |
| anxious | 😰 | 😰 |
| unknown | 🌀 | 🌀 |

---

#### B. 神锐评气泡（🔥 Roast Mode）

**视觉规格**：

| 属性 | 值 |
|---|---|
| 背景 | `var(--gradient-roast)` = `linear-gradient(135deg, #FF3860 0%, #FF8C42 100%)` |
| 边框 | 无 |
| 圆角 | `--radius-lg`（20px）|
| 阴影 | `--shadow-roast` |
| 内边距 | 上 16px，下 12px，左右 16px |
| 最大宽度 | 屏幕宽度 × 0.80 |
| 位置 | 成果页下方 1/3 处，水平居中（不跟随 bounding_box）|

**顶部角标**：

```
[🔥] [神锐评]
```
- 背景：`rgba(0,0,0,0.20)`，圆角 4px，padding: 2px 8px
- 字号：`text-micro`（11px/500），白色

**正文样式**：字号 `text-title-l`（18px/600），italic，白色，text-shadow `0 1px 3px rgba(0,0,0,0.30)`

---

#### 气泡动效规格

**标准气泡弹出**：

```css
@keyframes bubble-in {
  0%   { opacity: 0; transform: scale(0.5) translateY(8px); }
  70%  { opacity: 1; transform: scale(1.04) translateY(-2px); }
  100% { opacity: 1; transform: scale(1) translateY(0); }
}
/* 持续：300ms | 缓动：cubic-bezier(0.34, 1.56, 0.64, 1) */
/* transform-origin：气泡尾巴尖端位置 */
```

**神锐评气泡弹出**：

```css
@keyframes roast-bubble-in {
  0%   { opacity: 0; transform: scale(0.3) rotate(-5deg); }
  60%  { opacity: 1; transform: scale(1.08) rotate(1.5deg); }
  80%  { transform: scale(0.97) rotate(-0.5deg); }
  100% { transform: scale(1) rotate(0deg); }
}
/* 持续：450ms | 缓动：cubic-bezier(0.22, 1, 0.36, 1) */

/* 同步震屏 */
@keyframes screen-shake {
  0%, 100% { transform: translateX(0); }
  25%       { transform: translateX(-3px); }
  75%       { transform: translateX(3px); }
}
/* 震屏：200ms，delay 100ms，作用于结果页最外层容器 */
```

**气泡退出**：

```css
@keyframes bubble-out {
  0%   { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.85); }
}
/* 持续：200ms，ease-in */
```

---

### 2.3 全量 UI 状态枚举（快照模式）

#### 阶段一：构图辅助（Composition Phase）

| 状态 ID | 触发条件 | 视觉表现 | 持续时间 |
|---|---|---|---|
| `vf_no_pet` | 启动后默认 / 无宠物 | 取景框白色边框，快门 disabled，提示文案 | 至宠物入镜 |
| `vf_too_small` | 检测到宠物但面积 < 8% | 取景框黄色，快门 disabled | 至宠物靠近 |
| `vf_partial` | 宠物头部超出框边界 | 取景框黄色，快门 disabled | 至调整到位 |
| `vf_ready` | 宠物到位（面积 ≥ 8%，头部完整）| 取景框绿色脉冲 glow，快门 active | 用户按快门前 |
| `offline` | `navigator.onLine=false` | 取景框白色，快门 disabled，顶部 OnlineStatusPill | 至恢复网络 |
| `first_launch` | 首次启动 App | PermissionSheet 底部弹层（§2.4）| 用户确认前 |
| `permission_denied` | 摄像头权限被拒绝 | 全屏权限拒绝态（§2.4）| 用户去设置前 |

#### 阶段二：读心仪式（Ritual Phase）

| 状态 ID | 持续时间 | 视觉表现 |
|---|---|---|
| `ritual_flash` | 0~300ms | 白色全屏闪光（§2.6 Phase 0）|
| `ritual_develop` | 0~2000ms | 暗房显影动画（§2.6 Phase 1）|
| `ritual_scan` | 2000ms ~ Vision返回 | 激光扫描 + Emoji轮盘 + 文案轮播（§2.6 Phase 2）|
| `ritual_decode` | Vision返回 ~ LLM返回+300ms | 打字机独白解码（§2.6 Phase 3）|
| `ritual_error_timeout` | Vision 超时（>5s）| 仪式中断，ErrorToast，退回构图页 |
| `ritual_error_api` | 4xx/5xx | 仪式中断，ErrorToast，退回构图页 |
| `ritual_offline` | `isOnline()=false` | 仪式照常进行，数据来自 OFFLINE_FALLBACK 静态库 |

#### 阶段三：成果展示（Result Phase）

| 状态 ID | 触发条件 | 视觉表现 |
|---|---|---|
| `result_display` | 读心仪式完成 | 静态照片 + 独白气泡 + 底部保存/分享栏（§2.7）|
| `result_cooldown` | 成果页 3s 内 | ShutterButton（如用户切回构图）灰色倒计时 |
| `upload_idle` | 用户点击 UploadButton | 白色背景 + 虚线上传区（64px 图标 + "点击选择照片"）|
| `upload_selected` | 图片已选 | 图片预览 + "开始识别" 主按钮 |
| `upload_detecting` | 识别中（走仪式流程）| 图片预览 + 仪式 overlay（Phase 1~3）|
| `upload_success` | 识别完成 | 图片 + 独白气泡 + 保存/分享栏 |
| `upload_error_format` | 格式不支持 | ErrorToast："请上传 JPG/PNG/HEIC 格式" |

---

### 2.4 摄像头权限引导弹窗与隐私协议页

#### 权限引导底部弹层（PermissionSheet）

**布局结构**：

```
[─── 底部 Sheet ─────────────────────────────]
│  [拖拽把手：40×4px 灰色 pill，居中，top 12px]  │
│                                               │
│  [插画区：摄像头 + 猫咪探头 SVG，140×140px]   │
│                                               │
│  PetMind 需要使用你的摄像头                   │  ← text-title-l，居中
│                                               │
│  我们仅将画面发送给 AI 分析，                 │  ← text-body，居中
│  不存储在任何服务器上，                       │     --color-text-secondary
│  分析完成后即刻丢弃。                         │
│                                               │
│  [         允许使用摄像头         ]           │  ← Primary Button，全宽，高 56px
│  [         使用照片上传代替       ]           │  ← Ghost Button，全宽，高 56px
│                                               │
│       [隐私政策]    [用户协议]                 │  ← Caption，link 色 --color-primary
│                                               │
│  [─── env(safe-area-inset-bottom) ────────]  │
[────────────────────────────────────────────]
```

**按钮规格**：

| 按钮 | 背景 | 文字颜色 | 圆角 | 高度 |
|---|---|---|---|---|
| 允许使用摄像头（Primary）| `--color-primary` | 白色 | `--radius-lg` | 56px |
| 使用照片上传代替（Ghost）| 透明，border `1.5px solid --color-border` | `--color-text-primary` | `--radius-lg` | 56px |

**弹层动画**：

```css
/* 进场 */
Sheet: translateY(100%) → translateY(0)，300ms，ease-out
背景遮罩: opacity 0 → 0.50（黑色），300ms

/* 退场 */
Sheet: translateY(0) → translateY(100%)，250ms，ease-in
背景遮罩: opacity 0.50 → 0，250ms
```

**点击遮罩不关闭弹层**（强制决策，必须二选一）。

#### 权限永久拒绝态（全屏）

| 属性 | 值 |
|---|---|
| 背景 | `--color-camera-bg`（#0A0A1A）|
| 插画 | 摄像头 + 锁图标 SVG，120×120px，居中 |
| 标题 | "需要摄像头权限"，`text-title-l`，白色 |
| 正文 | "请在手机设置中开启 PetMind 的摄像头权限，或使用照片上传模式体验 AI 识别。"，rgba(255,255,255,0.7) |
| 主按钮 | "去设置开启"（全宽，56px，`--color-primary`）|
| 次按钮 | "使用照片上传"（Ghost 样式）|

---

### 2.5 错误状态组件

#### 顶部 Toast 通知条（ErrorToast）

| 属性 | 值 |
|---|---|
| 宽度 | 屏幕宽度 - 32px |
| 圆角 | `--radius-md`（12px）|
| 内边距 | 上下 12px，左右 16px |
| 最小高度 | 52px |
| 位置 | `position: fixed`，top = `env(safe-area-inset-top) + 8px` |
| 自动消失 | 4 秒（可提前点击 × 关闭）|

**三种类型**：

| 类型 | 背景色 | 左侧强调边框 | 图标 | 使用场景 |
|---|---|---|---|---|
| error | `rgba(45,0,0,0.92)` | 4px solid `--color-error` | ⚠️ | API 错误、超时 |
| warning | `rgba(42,32,0,0.92)` | 4px solid `--color-warning` | ⚡ | 网络不稳定 |
| info | `rgba(0,26,45,0.92)` | 4px solid `--color-info` | ℹ️ | 一般提示 |

**Toast 动画**：

```css
/* 进场 */
translateY(-110%) → translateY(0)，280ms，cubic-bezier(0.34,1.56,0.64,1)
/* 退场 */
translateY(0) → translateY(-110%)，220ms，ease-in
```

#### 画面质量警告（QualityWarningBanner）

在成果页顶部展示（Vision API 返回 frame_quality=blurry/dark 时）：

| 属性 | 值 |
|---|---|
| 高度 | 44px |
| 背景 | `rgba(253,203,110,0.92)` |
| 内容 | 图标 16px + `text-caption`（模糊 → 🔍 "画面有点模糊" / 过暗 → 💡 "光线较暗"）|
| 进场 | `translateY(-44px) → translateY(0)`，200ms |
| 退场 | 3s 后自动退场 |

> 注：快照模式已废弃取景器全屏 NoPetState 遮罩，改为取景框颜色引导（§2.1）。

---

### 2.6 7 秒读心仪式（Reading Ritual）— 核心视觉分镜

> **设计理念**：7 秒不是等待，是仪式感。这段时间必须让用户感受到"有某种神秘力量正在解读我的宠物"。
> 仪式弹性适配 5~7 秒的真实 API 延迟，Phase 2 和 Phase 3 自动伸缩。

#### 仪式时间轴总览

```
按下快门
├── Phase 0  │ 0ms~300ms    │ 白色闪光 + 快门音效
├── Phase 1  │ 0~2000ms     │ 暗房显影（固定 2s）
├── Phase 2  │ 2000ms ~ *   │ 神经扫描（弹性，等待 Vision API Step 1）
├── Phase 3  │ * ~ end      │ 打字机解码（弹性，等待 LLM Step 2 + 最少 500ms）
└── Reveal   │ end          │ 气泡弹出 + 啵声 + 保存按钮滑入

(*) = Vision API Step 1 返回时间点（预期 3~5s 后）
end = LLM Step 2 返回后 + ≥ 300ms 打字机最短播放时间
```

---

#### Phase 0：快门闪光（0 ~ 300ms）

**触发**：用户手指离开 ShutterButton（`touchend` / `click`）的瞬间。

| 动作 | 时序 | 规格 |
|---|---|---|
| 快门音效播放 | 0ms | `SFX_SHUTTER`（详见 §3）|
| 触觉反馈 | 0ms | `navigator.vibrate([50])`（清脆一击）|
| 白色全屏蒙层淡入 | 0ms | opacity 0 → 1，持续 40ms |
| 执行 `captureFrame()` | 40ms（峰值）| cameraService 冻结画面，Canvas 截帧 |
| 白色蒙层淡出 | 40ms → 300ms | opacity 1 → 0，ease-out |
| 摄像头流停止 | 300ms | `video.pause()`，切换至冻结帧（节省资源）|
| 仪式暗色蒙层淡入 | 250ms | `rgba(10,10,26,0.85)` overlay，opacity 0 → 1，250ms |

---

#### Phase 1：暗房显影（0 ~ 2000ms）

> 视觉比喻：宠物的"灵魂照片"正在暗室中被冲洗出来。

**层级结构（叠加在冻结帧上方）**：

```
[冻结帧底图]             ← 滤镜：grayscale(80%) brightness(45%)，仪式开始瞬间应用
  └── [胶片颗粒叠加层]   ← 伪随机噪点动画，opacity 0.18，每 120ms 刷新一帧
  └── [显影矩形窗口]     ← 全彩图像副本，clip-path 从中心向外扩展
  └── [底部状态文案]     ← "📷 正在显影..."
```

**显影矩形窗口动画**：

```css
@keyframes develop-reveal {
  0%   { clip-path: inset(48% 38% 48% 38% round 6px); } /* 中心一小块可见 */
  100% { clip-path: inset(0% 0% 0% 0% round 0px); }     /* 全图展开 */
}
/* 持续：1800ms，ease-in-out，forwards（保持最终状态）*/
/* 实现：在冻结帧上叠加一张正常滤镜的图像副本，用 clip-path 控制可见区域 */
```

**底部状态文案区**：

| 属性 | 值 |
|---|---|
| 内容 | `📷  正在显影...` |
| 位置 | 屏幕底部向上 20% 处，水平居中 |
| 字号 | `text-caption`（13px/400），白色，opacity 0.85 |
| 背景 | `rgba(0,0,0,0.45)` 胶囊，padding: 5px 14px，圆角 999px |

**Phase 1 结束过渡**：2000ms 时，胶片颗粒渐隐（200ms），显影完成，冻结帧滤镜渐回正常色彩（800ms，与 Phase 2 overlap）。

---

#### Phase 2：神经扫描（2000ms ~ Vision API 返回）

> 视觉比喻：AI 的神经网络正在扫描宠物的每一个面部细节。

**叠加层级**：

```
[正常色彩冻结帧]                  ← Phase 1 显影完成，滤镜过渡回正常
  └── [Layer A：激光双向扫描线]   ← 上下交叉扫描
  └── [Layer B：Emoji 轮盘]       ← Ghost Bubble 内高速滚动
  └── [Layer C：文案轮播]         ← 底部趣味文案
  └── [Layer D：宠物聚焦标注]     ← 有 bbox 缓存时显示
```

**Layer A：激光双向扫描线**：

```css
@keyframes scan-down {
  0%   { transform: translateY(-44px); }
  100% { transform: translateY(calc(100vh + 44px)); }
}
@keyframes scan-up {
  0%   { transform: translateY(calc(100vh + 44px)); }
  100% { transform: translateY(-44px); }
}
```

| 属性 | 主线 | 副线 |
|---|---|---|
| 方向 | 上 → 下 | 下 → 上 |
| 时长 | 750ms，linear，infinite | 750ms，linear，infinite，delay 375ms |
| 透明度 | opacity 0.72 | opacity 0.40 |
| 核心线 | 2px，`--color-primary` | 2px，`--color-primary` |
| 晕散 | 上下各 20px 渐变晕散（`transparent → rgba(94,74,227,0.15) → transparent`）| 上下各 12px |

**Layer B：Emoji 情绪轮盘（Slot Machine）**

Ghost Bubble 在宠物头部上方就位，内部 Emoji 高速滚动：

| 时间段 | 速度 | 说明 |
|---|---|---|
| Phase 2 开始 | 10 Emoji/s | 高速滚动，明确传达"这是 loading，不是结果" |
| Phase 2 持续 | 8 Emoji/s | 轻微减速 |
| Vision API 返回前 500ms | 5 Emoji/s | 明显减速，悬念建立 |
| Vision API 返回后 | 渐停 0.6s | requestAnimationFrame 指数衰减至停止 |
| 停止时 | — | Emoji 定格在真实情绪，播放轻微弹跳：scale 1 → 1.2 → 1，200ms |

Emoji 滚动序列：`😸 → 😴 → 🧐 → 😋 → 😾 → 🎮 → 😱 → 😒 → 😰 → 🌀 → 循环`

**Ghost Bubble 规格**：

| 属性 | 值 |
|---|---|
| 背景 | `rgba(255,255,255,0.30)` |
| 边框 | `1.5px dashed rgba(255,255,255,0.50)` |
| 圆角 | `--radius-lg`（20px，与真实气泡一致）|
| 尺寸 | 宽 140px × 高 52px（约一条短独白的尺寸）|
| backdrop-filter | `blur(8px)` |
| 位置 | 基于本地模型最后的 bbox 计算（同 `calcBubbleAnchor()`），无 bbox 时取景框中心上方 |
| 进场动画 | opacity 0 → 1，scale 0.8 → 1.0，350ms，cubic-bezier(0.34,1.56,0.64,1) |

**Layer C：文案轮播（猫/狗/通用三组）**

位于屏幕底部 18% 处，每 1.2s 切换一条（来源：`visionPrompts.js LOADING_TEXTS`）。

文案切换动效：

```css
/* 旧文案退出：向上飘 10px + 淡出，200ms */
/* 新文案进入：从下方飘入 + 淡入，200ms，与退出交叉 */
```

| 属性 | 值 |
|---|---|
| 字号 | `text-caption`（13px），白色，opacity 0.88 |
| 背景 | `rgba(10,10,26,0.55)` 胶囊，padding: 5px 14px，圆角 999px |
| 宠物种类选择 | 按本地模型最后识别的 petType 切换文案库 |

**Layer D：宠物聚焦标注（有 bbox 缓存时）**

- 淡紫色虚线方框（`--color-primary-light`，1.5px dashed，opacity 0.65）包围宠物区域
- 四角 L 形锁定动画（corner-lock，向中心收缩 12px，400ms，ease-out）
- 右上角小标签："👁️ 分析中"（`text-micro`，`rgba(0,0,0,0.50)` 背景）

---

#### Phase 3：打字机解码（Vision API 返回 ~ LLM 返回+300ms）

**触发**：Vision API Step 1 返回，获得 `emotion` + `bounding_box` + `entity_type`。

> 视觉比喻：AI 破译了宠物的内心密码，正在将神秘信号转化为人类能理解的语言。

**步骤时序**：

1. **Emoji 轮盘停止**（Step 1 返回后 0~600ms）
   - 减速停止，定格在真实情绪 Emoji（如 😾）
   - 停止时轻微弹跳：scale 1.0 → 1.22 → 1.0，220ms，cubic-bezier(0.34,1.56,0.64,1)

2. **Ghost Bubble 稳定**（600ms 后）
   - 背景从 `rgba(255,255,255,0.30)` 渐变至 `rgba(255,255,255,0.80)`，400ms
   - 内部显示：情绪 Emoji + 三个脉冲加载点（"..."）
   - 加载点动效（等待 LLM 返回期间）：

```css
@keyframes dot-pulse {
  0%, 80%, 100% { transform: scale(0.55); opacity: 0.35; }
  40%            { transform: scale(1.00); opacity: 1.00; }
}
/* 3个圆点，直径 8px，颜色 --color-primary，间距 6px */
/* Dot 1: delay 0ms；Dot 2: delay 180ms；Dot 3: delay 360ms */
/* 循环：1.4s infinite */
```

3. **打字机效果**（LLM Step 2 返回后）
   - 加载点淡出（150ms），文字开始逐字出现
   - 每个字出现动效：scale 0.75 → 1.0，opacity 0 → 1，90ms，ease-out
   - 字符速率：4~5 字/秒（requestAnimationFrame 控制，每帧间隔 200~250ms）
   - 光标（`│`）在最后一个字右侧闪烁（blink 500ms on/off，`--color-primary` 色）
   - 字体同正式气泡：`text-display`（20px/700）

4. **打字机完成**→ 触发 **Reveal**

---

#### Reveal：气泡弹出与仪式结束

**触发条件**：打字机完成，且 LLM 返回后已过 ≥ 300ms（保证最短仪式时长）。

| 动作 | 时序 | 规格 |
|---|---|---|
| 打字机光标消失 | 0ms | opacity 淡出，200ms |
| **气泡 Pop 动画** | 0ms | Ghost Bubble → 真实气泡；scale 1.0 → 1.08 → 1.0，300ms，cubic-bezier(0.34,1.56,0.64,1) |
| **啵声播放** | 0ms | `playSound('pop')`（详见 §3）|
| 触觉反馈 | 0ms | `[40]`（轻拍，识别成功）|
| 仪式 overlay 淡出 | 100ms | opacity 1 → 0，500ms，ease-in |
| 成果页底部操作栏滑入 | 300ms | `translateY(80px) → 0`，400ms，cubic-bezier(0.34,1.56,0.64,1) |

**神锐评场景（`contrast_detected: true`）**：

- Reveal 气泡动画改用 `roast-bubble-in`（§2.2）
- 同步震屏：`screen-shake` 200ms
- 触觉反馈改为 `[60, 40, 60]`（双击重击）

---

### 2.7 成果展示页（Result View）

> 读心仪式完成后，用户进入静态成果展示。这张"灵魂照片"可保存和分享。

#### 布局结构

```
<ResultScreen>
  ├── <StaticPhoto>                    // 全屏冻结帧（填满屏幕，object-fit: cover）
  │     └── <MonologueBubble>          // 独白气泡（静态定位，基于 Vision API bounding_box）
  │         └── （神锐评时：<RoastBubble> 居中底部）
  │
  ├── <TopBar>
  │     ├── <RetakeButton>             // 左侧："← 再拍一张"（44×44px 点击区）
  │     ├── <AppLogo>                  // 居中 Logo
  │     └── <QualityWarningBanner>    // frame_quality=blurry/dark 时显示（§2.5）
  │
  └── <BottomActionBar>               // 底部浮动操作栏（仪式结束后滑入）
        ├── <SavePhotoButton>          // 主操作：保存灵魂照片（含合成图）
        └── <ShareButton>             // 次操作：分享（图标按钮）
```

#### 顶部 RetakeButton

| 属性 | 值 |
|---|---|
| 内容 | `← 再拍一张`，`text-caption`（13px），白色，opacity 0.85 |
| 点击区 | ≥ 44×44px |
| 点击行为 | 清除当前结果 → 返回构图页（当前快门进入 cooldown 3s）|

#### 底部操作栏（BottomActionBar）

| 属性 | 值 |
|---|---|
| 高度 | 72px + `env(safe-area-inset-bottom)` |
| 背景 | `linear-gradient(to top, rgba(10,10,26,0.80) 0%, transparent 100%)` |
| 布局 | flex，gap 12px，justify-content: center，align-items: center，padding: 0 24px |
| 进场动画 | `translateY(80px) → 0`，400ms，cubic-bezier(0.34,1.56,0.64,1)，delay 300ms |

**保存到相册按钮（SavePhotoButton）**：

| 属性 | 值 |
|---|---|
| 尺寸 | 宽 172px，高 52px |
| 背景 | `--color-primary`（#5E4AE3）|
| 圆角 | `--radius-lg`（20px）|
| 内容 | `⬇ 保存灵魂照片`，`text-title-m`（16px/600），白色 |
| 点击行为 | 调用 Canvas 合成（§4.2）→ 下载 PNG 到相册 |
| 成功反馈 | 按钮 1.5s 内显示 `✓ 已保存`（绿底，scale 0.96 → 1.02 → 1.0）|
| 触觉反馈 | `[20, 20, 40]`（渐强上升感）|

**分享按钮（ShareButton）**：

| 属性 | 值 |
|---|---|
| 尺寸 | 52×52px |
| 背景 | `rgba(255,255,255,0.22)` |
| 圆角 | `--radius-sm`（8px）|
| 图标 | 24px 系统 share icon，白色 |
| 点击行为 | `navigator.share({ files: [pngBlob], title: '解读我家宠物的内心世界', text: monologue })` |
| 不支持时 | 降级为"长按图片保存" Toast 提示（info 类型）|

---

## 3. 听觉反馈规范（Audio Feedback）— P0 关键功能

> **为什么音效是 P0**：快门模式的仪式感 80% 来自听觉。
> 清脆的"咔嚓"声让用户确认操作成功；气泡弹出的"啵"声是揭秘时刻的点睛之笔。
> 没有这两个音效，整个体验会显得廉价且缺乏仪式感。

### 3.1 音效规格清单

| 音效 ID | 名称 | 用途 | 播放时机 | 目标时长 | 音色描述 |
|---|---|---|---|---|---|
| `SFX_SHUTTER` | 机械快门声 | 确认快门按下 | ShutterButton `touchend` 瞬间（0ms）| ≤ 200ms | 清脆、机械感、模拟单反相机 |
| `SFX_POP` | 气泡弹出声 | 独白气泡 Reveal | 气泡 Pop 动画开始（0ms）| ≤ 150ms | 轻盈、清脆、"啵"的感觉 |

**免费素材推荐来源**：

| 音效 | 平台 | 搜索词 | 许可证 |
|---|---|---|---|
| SFX_SHUTTER | [Mixkit.co](https://mixkit.co/free-sound-effects/camera/) | "camera shutter click" / "mechanical camera snap" | Mixkit 免费商用 |
| SFX_POP | [Mixkit.co](https://mixkit.co/free-sound-effects/pop/) | "bubble pop" / "ui pop light" / "cartoon pop" | Mixkit 免费商用 |
| 备选 | [Freesound.org](https://freesound.org) | 同上关键词，筛选 CC0 许可证 | CC0 公共领域 |

**音频格式要求**：

| 要求 | 规格 |
|---|---|
| 格式 | 同时提供 `.ogg`（Android/Chrome）和 `.mp3`（iOS Safari）|
| 采样率 | ≥ 44100Hz |
| 码率 | ≥ 128kbps |
| 单文件体积 | ≤ 50KB（不影响首屏加载速度）|
| 存放路径 | `public/sounds/shutter.mp3`、`public/sounds/shutter.ogg`、`public/sounds/pop.mp3`、`public/sounds/pop.ogg` |

---

### 3.2 Web Audio API 实现规范

#### 服务模块：`src/services/audioService.js`

```javascript
/**
 * audioService.js — PetMind 音效服务
 * 使用 Web Audio API 实现低延迟音效播放
 * 处理 iOS Safari 的 AudioContext 用户手势解锁限制
 */

let audioCtx = null;          // AudioContext 实例（延迟创建）
const soundBuffers = {};      // 预解码的 AudioBuffer 缓存
const rawBuffers = {};        // 原始 ArrayBuffer 缓存（解锁前暂存）

/**
 * 步骤 1：App 挂载后立即预加载音效文件（不创建 AudioContext）
 * 存储为 ArrayBuffer，等用户手势后再解码
 */
export async function preloadSounds() {
  const sounds = {
    shutter: pickFormat('/sounds/shutter', ['ogg', 'mp3']),
    pop:     pickFormat('/sounds/pop',     ['ogg', 'mp3']),
  };

  await Promise.allSettled(
    Object.entries(sounds).map(async ([id, src]) => {
      try {
        const res = await fetch(src);
        rawBuffers[id] = await res.arrayBuffer();
      } catch (e) {
        console.warn(`[audioService] 音效加载失败：${id}`, e);
      }
    })
  );
}

/** 选择浏览器支持的最优格式 */
function pickFormat(basePath, formats) {
  const audio = document.createElement('audio');
  for (const fmt of formats) {
    if (audio.canPlayType(`audio/${fmt}`) !== '') return `${basePath}.${fmt}`;
  }
  return `${basePath}.mp3`;
}

/**
 * 步骤 2：在首次用户手势中解锁 AudioContext 并解码所有音效
 * 必须在 ShutterButton 的 touchstart 事件中调用（iOS Safari 要求）
 * 调用一次即可，后续自动跳过
 */
export function unlockAudio() {
  if (audioCtx) return;  // 已解锁

  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    // 解码所有已预加载的 ArrayBuffer
    for (const [id, rawBuf] of Object.entries(rawBuffers)) {
      if (!rawBuf) continue;
      audioCtx.decodeAudioData(rawBuf.slice(0))
        .then(decoded => { soundBuffers[id] = decoded; })
        .catch(e => console.warn(`[audioService] 解码失败：${id}`, e));
    }
  } catch (e) {
    console.warn('[audioService] AudioContext 创建失败，音效静默降级', e);
    audioCtx = null;
  }
}

/**
 * 步骤 3：播放音效（低延迟，< 5ms 触发延迟）
 * @param {'shutter' | 'pop'} soundId
 * @param {number} [volume=1.0] 音量 0.0 ~ 1.0
 */
export function playSound(soundId, volume = 1.0) {
  if (!audioCtx || !soundBuffers[soundId]) return;  // 静默降级

  const source = audioCtx.createBufferSource();
  source.buffer = soundBuffers[soundId];

  const gainNode = audioCtx.createGain();
  gainNode.gain.value = Math.max(0, Math.min(1, volume));

  source.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  source.start(0);
}
```

**在 ShutterButton 中的集成方式**：

```javascript
// ShutterButton 组件挂载时：
import { unlockAudio, playSound } from '@/services/audioService';

button.addEventListener('touchstart', () => {
  unlockAudio();   // 解锁 AudioContext（iOS 要求在手势内）
}, { passive: true });

button.addEventListener('click', () => {
  playSound('shutter');   // 播放快门声
  // ... 其余快门逻辑
});

// Reveal 阶段：
// playSound('pop', 0.85);
```

---

### 3.3 降级策略

| 场景 | 处理方式 |
|---|---|
| iOS 静音拨片已拨至静音 | Web Audio API 自动遵循系统静音，无需额外处理 |
| AudioContext 创建失败 | `audioCtx = null`，`playSound()` 函数判空静默退出，不报错 |
| 音效素材加载失败（首次离线）| `rawBuffers[id]` 为空，`playSound()` 静默退出 |
| 浏览器不支持 Web Audio API | `window.AudioContext` 为 undefined，初始化跳过 |
| 用户期望静音（P2 设置项）| 未来可添加 `let globalMuted = false`，`playSound()` 冒头检查 |

---

## 4. P1 组件规范

### 4.1 多实体气泡布局规范

> v2.0 变更：多实体气泡同样仅在成果展示页静态显示，不实时追踪。布局规则不变。

#### 双宠物对话场景（scene_type: multi_pet）

| 宠物位置 | 气泡尾巴 | 展开方向 | 最大宽度 |
|---|---|---|---|
| 画面左半边（`box.x + box.width/2 < 0.5`）| bottom-left | 向右 | 屏幕宽 × 0.50 |
| 画面右半边 | bottom-right | 向左 | 屏幕宽 × 0.50 |

**碰撞检测**（防止气泡重叠）：

```javascript
const rect1 = bubble1.getBoundingClientRect();
const rect2 = bubble2.getBoundingClientRect();
const overlap = getVerticalOverlap(rect1, rect2);  // boundingBoxUtils.js
if (overlap > 0) {
  lowerBubble.style.transform = `translateY(${overlap + 8}px)`;
}
```

#### 神锐评场景（`contrast_detected: true`）

**神锐评气泡位置**（固定，不跟随 bounding_box）：

```css
.roast-bubble {
  position: absolute;
  bottom: calc(88px + env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  max-width: 80vw;
}
```

---

### 4.2 截图分享合成图（灵魂海报）规范

#### 合成图规格

| 参数 | 值 |
|---|---|
| 输出尺寸 | 1080 × 1350px（4:5 竖版，适配小红书/朋友圈）|
| 照片区 | 上方 1080 × 1080px（1:1，居中裁剪填充）|
| 品牌信息条 | 下方 1080 × 270px |
| 输出格式 | PNG，Canvas 2× 高清渲染 |

#### 品牌信息条设计（1080 × 270px）

```
┌──────────────────────────────────────────────────────────────┐
│  背景：linear-gradient(135deg, #0A0A1A 0%, #1A1040 100%)      │
│                                                              │
│  [PetMind SVG Logo]           宠物灵魂摄影师  [情绪 Pill]    │ ← Logo H:42px，margin-left:48px
│                                               [😾 傲 娇]     │ ← Pill 背景 --color-primary
│                                                              │
│  由 PetMind AI 生成 · 照片可能含有宠物心灵感应成分             │ ← 11px，白色 40%，margin-bottom:32px
└──────────────────────────────────────────────────────────────┘
```

**情绪 Pill 规格**：背景 `--color-primary`，圆角 999px，内边距 8px 20px，内容：情绪 Emoji + 情绪名，`text-title-m` 白色。

#### 独白气泡高清版参数

| 属性 | 屏幕版 | 合成图高清版（× 1.5）|
|---|---|---|
| 字号 | 20px | 30px |
| 圆角 | 20px | 30px |
| 尾巴尺寸 | 12×8px | 18×12px |
| 阴影 | `0 4px 20px rgba(0,0,0,0.16)` | `0 6px 30px rgba(0,0,0,0.20)` |

#### Canvas 合成流程（Dev 参考）

```
Step 1: 创建 canvas（1080 × 1350px，devicePixelRatio 2×）
Step 2: drawImage(capturedFrame, 0, 0, 1080, 1080)  // 上半区填充照片
Step 3: 将 bounding_box 坐标从屏幕比例转换至 1080px 比例
Step 4: 按高清版参数绘制独白气泡（文字、圆角、尾巴、阴影）
Step 5: fillRect() + createLinearGradient() 绘制品牌信息条背景
Step 6: 绘制 Logo SVG、情绪 Pill、版权文字
Step 7: canvas.toBlob('image/png') → navigator.share() 或触发下载
```

---

## 5. 完整组件库清单（快照模式 v2.0）

| 组件名称 | 变体 | 对应规范 | 优先级 | v2.0 变更说明 |
|---|---|---|---|---|
| `CompositionScreen` | — | §2.1 | P0 | 新增（替代旧 CameraScreen）|
| `ViewfinderGuide` | vf_no_pet / vf_too_small / vf_partial / vf_ready | §2.1 | P0 | 重写（新增4状态色）|
| `ShutterButton` | disabled / active / pressed / cooldown | §2.1 | P0 | 新增（替代旧 TriggerButton）|
| `CompositionHintLabel` | no_pet / too_small / partial / ready | §2.1 | P0 | 新增 |
| `ReadingRitualOverlay` | develop / scan / decode | §2.6 | P0 | 新增（核心仪式组件）|
| `FilmGrainLayer` | — | §2.6 Phase 1 | P0 | 新增（胶片颗粒效果）|
| `DualScanLine` | — | §2.6 Phase 2 | P0 | 新增（双向激光扫描）|
| `SlotMachineEmoji` | spinning / decelerating / stopped | §2.6 Phase 2 | P0 | 新增（情绪轮盘）|
| `GhostBubble` | loading / stabilized | §2.6 Phase 2~3 | P0 | 新增（Ghost 占位气泡）|
| `TypewriterBubble` | typing / complete | §2.6 Phase 3 | P0 | 新增（打字机独白）|
| `RitualLoadingText` | cat / dog / unknown | §2.6 Phase 2 | P0 | 新增（文案轮播）|
| `ResultScreen` | — | §2.7 | P0 | 新增（成果展示页）|
| `BottomActionBar` | result-mode | §2.7 | P0 | 新增（保存+分享）|
| `RetakeButton` | — | §2.7 | P0 | 新增 |
| `MonologueBubble` | standard / roast / offline | §2.2 | P0 | 同 v1.1（现为静态显示）|
| `ErrorToast` | error / warning / info | §2.5 | P0 | 同 v1.1 |
| `QualityWarningBanner` | blurry / dark | §2.5 | P0 | 同 v1.1（移至成果页顶部）|
| `PermissionSheet` | request / denied | §2.4 | P0 | 同 v1.1 |
| `OnlineStatusPill` | offline | §2.1, §2.3 | P0 | 同 v1.1 |
| `UploadDropZone` | idle / selected / detecting / error | §2.3 | P0 | 同 v1.1 |
| `TopBar` | composition / result | §2.1, §2.7 | P0 | 微调（新增 RetakeButton）|
| `BottomBar` | composition-mode | §2.1 | P0 | 微调（ShutterButton 替代 TriggerButton）|
| `MultiEntityBubbleLayout` | multi_pet / contrast_scene | §4.1 | P1 | 同 v1.1 |
| `ShareCanvas` | — | §4.2 | P1 | 微更新（品牌条文案）|
| ~~`ScanLineAnimation`~~ | — | — | 废弃 | 已整合进 ReadingRitualOverlay |
| ~~`CooldownIndicator`~~ | — | — | 废弃 | ShutterButton.cooldown 内置处理 |
| ~~`TriggerButton`~~ | — | — | 废弃 | 由 ShutterButton 替代 |

---

## 6. 无障碍规范

遵循 WCAG 2.1 AA：

| 要求 | 规格 | 状态 |
|---|---|---|
| 最小点击区 | 所有可交互元素 ≥ 44×44px | ✅（ShutterButton 80×80px，大幅超出）|
| 独白文字字号 | ≥ 16px | ✅（气泡正文 20px）|
| 主色文字对比度 | `#5E4AE3` on `#FFFFFF` = **5.8:1** | ✅ AA 标准 |
| 气泡文字对比度 | `#1A1A2E` on `rgba(255,255,255,0.96)` = **16.1:1** | ✅ AAA 标准 |
| 神锐评白字对比度 | 白色 on 渐变（深色端 3.5:1）| ⚠️ 对策：`text-shadow: 0 1px 3px rgba(0,0,0,0.40)` 提升感知对比度 |
| 焦点可见性 | 键盘导航时显示 3px `--color-primary` outline | ✅ |
| 屏幕阅读器 | 气泡容器 `role="status" aria-live="polite"` | ✅ |
| ARIA 标签 | ShutterButton 各状态对应 aria-label | ✅（"拍照"/"等待宠物入镜"/"冷却中，Xs 后可拍"）|
| **音效无障碍** | 音效跟随系统静音（Web Audio API 原生支持）| ✅ |

---

## 7. 体感优化规范（快照模式版）

### 7.1 构图辅助即时反馈

| 元素 | 触发时机 | 效果 |
|---|---|---|
| 取景框颜色变化 | 本地模型输出（< 100ms）| 边框色 + glow 350ms ease 过渡 |
| 提示文案更新 | 同上 | crossfade 200ms |
| ShutterButton 激活 | 首次进入 `vf_ready` | opacity 0.35 → 1.0，300ms + 脉冲开始 |
| 触觉：构图到位 | 首次进入 `vf_ready` | `[30]`（轻微提示）|
| 触觉：快门按下 | ShutterButton `touchend` | `[50]`（清脆一击，配合快门声）|

### 7.2 读心仪式情感文案

在 Phase 2 神经扫描阶段，循环播放 `visionPrompts.js LOADING_TEXTS`，按本地模型最后识别的宠物种类选择：

- 🐱 **猫系**（10条）：由 visionPrompts.js 管理，此处不重复
- 🐶 **狗系**（10条）：同上
- 🌀 **通用**（7条）：同上

切换频率：1.2s/条。切换动效：旧文案 200ms 上飘淡出，新文案 200ms 下飘淡入（交叉播放）。

### 7.3 触觉反馈规范（快照模式更新版）

```javascript
function haptic(pattern) {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
  // iOS Safari 不支持 → 静默降级
}
```

| 事件 | 震动模式（ms）| 感受 |
|---|---|---|
| 构图到位（`vf_ready`）| `[30]` | 轻微提示，"准备好了" |
| 快门按下 | `[50]` | 清脆一击，配合快门声 |
| 识别成功（普通情绪）| `[40]` | 轻拍一下，气泡弹出时 |
| 识别成功（神锐评）| `[60, 40, 60]` | 双击重击，震屏配合 |
| 识别失败 / API 错误 | `[30, 20, 30, 20, 30]` | 三短振，轻柔 |
| 保存成功 | `[20, 20, 40]` | 渐强上升感 |
| 冷却中点击快门 | `[10]` | 几乎无感，弹性阻力 |
| 离线状态切换 | `[50, 30, 20]` | 下沉渐弱 |
| 网络恢复 | `[20, 20, 40]` | 渐强上升感 |

### 7.4 UI 响应性硬性技术要求（致 Dev）

| 要求编号 | 要求描述 | 违规表现（禁止出现）|
|---|---|---|
| R-01 | 所有 API 调用必须异步，禁止同步操作阻塞主线程 | 取景器画面卡顿 |
| R-02 | 仪式期间冻结帧（`<img>` 或 Canvas）持续渲染，不得黑屏 | 用户看到空白 |
| R-03 | 仪式期间"← 再拍一张"按钮保持可点击，点击立即中止仪式 | 点击无响应 |
| R-04 | 每个 fetch 请求绑定 `AbortController`，点击"再拍一张"时立即 abort | 后台请求继续运行 |
| R-05 | 所有动画使用 `transform` / `opacity`，禁止触发 Layout 或 Paint | 动画期间帧率 < 60fps |
| R-06 | 打字机效果用 `requestAnimationFrame` 驱动，不得用 `setInterval` | 文字出现不流畅 |
| R-07 | 动画渲染组件添加 `will-change: transform` CSS 提示 GPU 合成 | 低端机掉帧 |
| R-08 | 本地模型推理循环在仪式期间暂停，Reveal 后恢复 | 仪式期间 CPU 占用高 |
| **R-09** | **音频上下文必须在用户首次触摸后解锁**（§3.2 `unlockAudio()`），禁止页面加载时创建 | iOS 音效无声 |
| **R-10** | **`captureFrame()` 必须在闪光峰值（40ms）时执行**，确保捕获用户期望的那一帧 | 截图与预期帧不符 |
| **R-11** | **摄像头流在闪光结束后（300ms）暂停**（`video.pause()` 或 `srcObject = null`），节省设备资源 | 仪式期间摄像头继续耗电 |

**测试基准设备**（Dev 必须在以下设备验证帧率 ≥ 60fps）：
- iPhone SE 2020（最低端支持 iOS 15 的机型）
- Android 中端机：Snapdragon 695 及以上

---

### 7.5 优化方案优先级汇总

| 方案 | 优先级 | 实现复杂度 | 体验提升 |
|---|---|---|---|
| 取景框构图辅助状态色（§7.1）| P0 | 低 | ⭐⭐⭐⭐ |
| 快门音效（§3）| P0 | 低 | ⭐⭐⭐⭐⭐ |
| 气泡弹出音效（§3）| P0 | 低 | ⭐⭐⭐⭐⭐ |
| Phase 0 闪光动画（§2.6）| P0 | 低 | ⭐⭐⭐⭐ |
| Phase 1 暗房显影（§2.6）| P0 | 中 | ⭐⭐⭐⭐⭐ |
| Phase 2 双向激光扫描（§2.6）| P0 | 低 | ⭐⭐⭐⭐ |
| Phase 2 Emoji 情绪轮盘（§2.6）| P0 | 中 | ⭐⭐⭐⭐⭐（惊喜感最强）|
| Phase 2 文案轮播（§2.6）| P0 | 低 | ⭐⭐⭐⭐ |
| Phase 3 打字机解码（§2.6）| P0 | 中 | ⭐⭐⭐⭐⭐ |
| Reveal 保存/分享栏（§2.7）| P0 | 低 | ⭐⭐⭐⭐ |
| 触觉反馈（§7.3）| P0 | 低 | ⭐⭐⭐ |
| 合成图海报（§4.2）| P1 | 高 | ⭐⭐⭐⭐ |
| 多实体神锐评（§4.1）| P1 | 高 | ⭐⭐⭐⭐⭐ |
