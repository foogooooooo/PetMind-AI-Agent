# AI 链路技术规格文档 — PetMind · 宠物灵魂摄影师
> 版本：v2.0 | 作者：👤 员工 | 日期：2026-02-21
> **架构转型**：极简快照模式（Snapshot Mode）
> **核心变更**：本地模型改为构图辅助 → 手动快门触发 → 两步云端调用（情绪分析 + 独白生成）

---

## ⚠️ v2.0 重大架构变更声明

| 变更项 | v1.0（实时模式）| v2.0（快照模式）|
|---|---|---|
| **本地模型职责** | 智能截帧 + 触发云端 | **仅构图辅助**（取景框颜色引导）|
| **云端触发方式** | 本地模型质量评分自动触发 | **用户手动按下快门** |
| **云端调用次数** | 每次最佳帧 1 次合并调用 | **每次快门固定 2 步调用** |
| **图片质量** | 长边 1024px，low detail | **长边 2048px，high detail** |
| **frameSelectionService** | 核心模块 | **已废弃，不再引入** |
| **throttleService** | 智能截帧冷却 | **简化为快照冷却（3s per shot）** |

---

## 1. 系统架构概述

### 1.1 设计哲学（v2.0）

**快照模式的本质是化延迟为仪式**。

- 用户举起手机构图 → 本地模型引导（< 100ms）→ 绿色取景框亮起
- 用户满意时主动按下快门 → 一张精心构图的好照片
- 等待 5~7 秒的云端分析 → 读心仪式将这段等待变为"揭秘期待"
- 独白气泡弹出 → 分享给朋友

用户再也不用对着手机等待自动识别，而是像拍照一样，**有意识地创作**一张"灵魂照片"。

### 1.2 整体架构图（v2.0 快照模式）

```mermaid
flowchart TD
    CAM[摄像头实时流 30fps] --> LOOP

    subgraph LOCAL["🟢 本地层 — 构图辅助（< 100ms，免费）"]
        LOOP[localDetectionService\n推理循环 10fps / 100ms 间隔]
        LOOP --> |TF.js COCO-SSD| DET{宠物检测结果}
        DET --> |未检测到 or confidence < 0.50| VF_NOPET[compositionService\n状态: vf_no_pet]
        DET --> |检测到宠物| COMP[compositionService\n评估构图质量]
        COMP --> |bbox面积 < 8%| VF_SMALL[状态: vf_too_small]
        COMP --> |头部超出取景框| VF_PART[状态: vf_partial]
        COMP --> |面积 ≥ 8% + 头部完整| VF_READY[状态: vf_ready\n快门按钮激活]
    end

    subgraph SHUTTER["📸 快门触发（用户主动操作）"]
        VF_READY -->|用户按下快门| CAPTURE[cameraService.captureFrame\n2048px长边 + JPEG quality 0.90 + ≤1.5MB]
        CAPTURE --> FLASH[白色闪光动画\n+ 快门音效 SFX_SHUTTER]
        FLASH --> RITUAL[ReadingRitualOverlay\nPhase 1: 暗房显影 0~2s]
    end

    subgraph CLOUD["☁️ 云端层 — 两步精准识别"]
        RITUAL --> STEP1["visionService.analyzeEmotion()\nStep 1: 情绪分析 ONLY\n2048px / high detail / 5s超时\n返回: emotion + bbox + entities"]
        STEP1 --> |成功| STEP1_OK[Phase 2→3 过渡\nEmoji轮盘停止 + 打字机准备]
        STEP1 --> |超时/5xx| ERR1[ErrorToast + 退回构图页]
        STEP1 --> |4xx| ERR2[ErrorToast，不重试]
        STEP1_OK --> STEP2["monologueService.generateCandidates()\nStep 2: 独白生成 3候选\ngpt-4o-mini / 3s超时"]
        STEP2 --> |成功| RESULT[返回完整结果\n情绪 + bounding_box + 独白候选[3]]
        STEP2 --> |失败/超时| FALLBACK[OFFLINE_FALLBACK 降级\n按 emotion+petType 查静态库]
    end

    subgraph RITUAL_UI["🎬 读心仪式 UI 同步"]
        RITUAL --> P1[Phase 1: 暗房显影\n0~2000ms 固定]
        P1 --> P2[Phase 2: 神经扫描\n等待 Step 1 返回]
        STEP1_OK --> P3[Phase 3: 打字机解码\n等待 Step 2 返回]
        RESULT --> REVEAL["Reveal: 气泡弹出\n+ SFX_POP + 保存按钮滑入"]
        FALLBACK --> REVEAL
    end
```

### 1.3 本地层与 UI 的事件接口（关键契约，v2.0 更新）

| 事件名 | 触发时机 | 携带数据 | UI 行为 |
|---|---|---|---|
| `onCompositionChange` | 本地模型每次推理完成（< 100ms）| `{ state, petType, confidence, boundingBox }` | 取景框颜色变化 + 提示文案更新 + 快门按钮状态切换 |
| `onModelReady` | TF.js 模型加载完成 | — | 隐藏"AI 就绪中..."加载状态，开始构图辅助 |
| `onModelError` | 模型加载失败 | `error` | 降级模式（快门始终可按，取景框无状态色引导）|

> v2.0 移除的事件：`onPetDetected`、`onNoPet`、`onCloudTrigger`（已由用户快门操作替代）

---

## 2. 本地检测层（localDetectionService）

### 2.1 模型选型：TF.js COCO-SSD（与 v1.0 一致）

| 属性 | 值 |
|---|---|
| 库 | `@tensorflow/tfjs` + `@tensorflow-models/coco-ssd` |
| 模型变体 | `lite_mobilenet_v2`（轻量版，推荐移动端）|
| 模型大小 | ~5.2MB（首次 CDN 加载，后缓存至 IndexedDB）|
| 宠物类别 | COCO 80 类中的 `cat`、`dog`（原生支持）|
| 推理后端 | WebGL（优先，GPU 加速）→ WASM（降级）→ CPU（最终降级）|
| 推理速度 | WebGL: 30~60ms/次；WASM: 80~150ms/次 |
| 推理频率 | 每 100ms 一次（10fps），不影响摄像头 video 30fps 渲染 |

### 2.2 主线程推理（iOS 兼容性决策，不变）

iOS Safari 15~16.3 不支持 OffscreenCanvas，Web Worker 中无法获取视频帧。选择主线程 `setInterval` 方案，降低推理频率（100ms）减少 UI 线程占用。

**v2.0 变更**：仪式进行时，调用 `stopInferenceLoop()` 暂停推理，节省 CPU/GPU 资源。

### 2.3 接口定义（v2.0，仅构图辅助）

```javascript
// localDetectionService.js（v2.0 职责）

// 初始化 TF.js 后端和 COCO-SSD 模型
async function initLocalModel(): Promise<void>

// 启动构图辅助推理循环
function startInferenceLoop(videoEl: HTMLVideoElement): void

// 停止推理（仪式期间调用，节省资源）
function stopInferenceLoop(): void

// 注册事件回调（v2.0 事件缩减）
function on(event: 'onCompositionChange' | 'onModelReady' | 'onModelError',
           callback: Function): void

// 释放模型（App 退出时）
function disposeModel(): void
```

---

## 3. 构图辅助层（compositionService）— v2.0 新增

> 替代 v1.0 的 frameSelectionService，职责从"触发云端"简化为"计算构图状态"。

### 3.1 构图状态计算逻辑

```javascript
// compositionService.js

/**
 * 将本地检测结果转换为构图辅助状态
 * 供 UI 层更新取景框颜色和快门按钮状态
 *
 * @param {LocalDetectionResult|null} result - 本地模型输出，null 表示无宠物
 * @param {{ x, y, width, height }} viewfinderNorm - 取景框归一化范围（0~1）
 * @returns {'vf_no_pet' | 'vf_too_small' | 'vf_partial' | 'vf_ready'}
 */
export function calcCompositionState(result, viewfinderNorm) {
  // 无检测结果或置信度不足
  if (!result || result.confidence < 0.50) return 'vf_no_pet';

  const bb = result.boundingBox; // 归一化坐标，0~1

  // 宠物面积过小（< 8% 画面）
  const area = bb.width * bb.height;
  if (area < 0.08) return 'vf_too_small';

  // 宠物头部（bbox 上半部分）超出取景框边界
  const headY = bb.y; // bbox 顶边即头部近似位置
  const vf = viewfinderNorm;
  const outsideFrame = (
    bb.x < vf.x ||
    headY < vf.y ||
    (bb.x + bb.width) > (vf.x + vf.width) ||
    headY < vf.y
  );
  if (outsideFrame) return 'vf_partial';

  // 所有条件满足
  return 'vf_ready';
}

/**
 * 获取上次成功的本地检测结果（供仪式 Phase 2 的聚焦标注使用）
 * @returns {LocalDetectionResult|null}
 */
export function getLastDetection(): LocalDetectionResult | null
```

### 3.2 与 localDetectionService 的协作

```javascript
// App 层集成示例
import { calcCompositionState } from '@/services/compositionService';

localDetectionService.on('onCompositionChange', ({ detectionResult }) => {
  const state = calcCompositionState(detectionResult, VIEWFINDER_NORM);
  uiStore.setCompositionState(state);
  uiStore.setLastDetection(detectionResult); // 缓存供仪式使用
});
```

> 注：frameSelectionService.js（v1.0 产物）在 v2.0 **不再引入**，但文件保留作历史参考，不删除。

---

## 4. 摄像头服务（cameraService）— v2.0 更新

### 4.1 主要变更：图片质量升级

| 参数 | v1.0 | v2.0 |
|---|---|---|
| 截帧长边上限 | 1024px | **2048px** |
| JPEG 压缩质量 | 0.85 | **0.90** |
| 最大文件大小 | 800KB | **1536KB（1.5MB）** |

### 4.2 接口定义（v2.0）

```javascript
// cameraService.js（v2.0 更新）

// 初始化摄像头
async function initCamera(
  videoEl: HTMLVideoElement,
  facingMode?: 'environment' | 'user'
): Promise<MediaStream>

// 切换前后置摄像头
async function switchCamera(videoEl: HTMLVideoElement): Promise<MediaStream>

// 停止摄像头流，释放资源
function stopCamera(): void

/**
 * 截取当前帧并压缩
 * v2.0 变更：长边上限 2048px，quality 0.90，最大 1.5MB
 * 应在快门闪光峰值（40ms）时调用
 */
async function captureFrame(videoEl: HTMLVideoElement): Promise<{
  base64: string;   // JPEG Base64，不含 data URI 前缀
  width: number;    // 实际宽度（px）
  height: number;   // 实际高度（px）
  sizeKB: number;   // 压缩后大小
}>

// 处理用户上传的图片（压缩逻辑相同）
async function processUploadedFile(file: File): Promise<{
  base64: string; width: number; height: number; sizeKB: number;
}>
```

### 4.3 captureFrame 压缩算法（v2.0 更新）

```javascript
// 分辨率调整逻辑（v2.0 长边上限 2048px）
const MAX_LONG_EDGE_PX = parseInt(import.meta.env.VITE_MAX_IMAGE_LONG_EDGE_PX) || 2048;
const MAX_SIZE_KB = parseInt(import.meta.env.VITE_MAX_IMAGE_SIZE_KB) || 1536;

// quality 从 0.90 开始，每次下降 0.05，直至文件 ≤ MAX_SIZE_KB
let quality = 0.90;
while (sizeKB > MAX_SIZE_KB && quality >= 0.60) {
  quality -= 0.05;
  // 重新压缩
}
```

---

## 5. 快照服务（snapshotService）— v2.0 新增

> 编排两步云端调用，是快照模式的核心业务逻辑层。

### 5.1 两步调用架构

```
Step 1: visionService.analyzeEmotion(imageBase64, localHint)
  输入：2048px JPEG + 本地检测上下文
  职责：识别情绪、bounding box、画面质量、场景类型
  使用模型：gpt-4o（或 claude-opus-4-6）
  图片 detail 级别：high（获取最高精度）
  超时：5000ms
  返回：SnapshotEmotionResult（不含独白）

Step 2: monologueService.generateCandidates(emotionResult, count=3)
  输入：Step 1 返回的情绪结果
  职责：生成 3 条独白候选
  使用模型：gpt-4o-mini（轻量，仅生成文字）
  超时：3000ms
  返回：MonologueCandidates { candidates: string[3], selected: string }
```

### 5.2 接口定义

```javascript
// snapshotService.js

/**
 * 执行完整的快照识别流程（两步调用）
 * @param {string} imageBase64 - cameraService.captureFrame 返回的 base64
 * @param {LocalDetectionResult|null} localHint - 本地模型最后的检测结果（构图辅助缓存）
 * @returns {Promise<SnapshotResult>}
 */
async function analyzeSnapshot(
  imageBase64: string,
  localHint: LocalDetectionResult | null
): Promise<SnapshotResult>

/**
 * SnapshotResult 数据结构
 */
interface SnapshotResult {
  // 来自 Step 1（Vision）
  scene_type: 'solo_pet' | 'multi_pet' | 'pet_with_human' | 'contrast_scene' | 'no_pet';
  pet_detected: boolean;
  frame_quality: 'good' | 'blurry' | 'dark';
  entities: Entity[];
  contrast_detected: boolean;
  contrast_description: string | null;
  scene_commentary: string | null;  // 神锐评

  // 来自 Step 2（LLM）
  monologue: string;          // 选定独白（candidates[0] 或最优候选）
  candidates: string[];       // 全部 3 条候选（供未来"换一条"功能使用）
  monologue_source: 'llm' | 'offline_fallback';  // 标记来源
}

interface Entity {
  entity_id: number;
  entity_type: 'cat' | 'dog' | 'human';
  breed_hint: string;
  emotion: string | null;
  confidence: number;
  reasoning: string;
  bounding_box: { x: number; y: number; width: number; height: number };
  monologue: string | null;   // v2.0: 此字段始终为 null（独白由 Step 2 生成）
}
```

### 5.3 调用时序与仪式 UI 同步

```javascript
// snapshotService.js 内部实现示意
async function analyzeSnapshot(imageBase64, localHint) {
  // Step 1 开始 → 仪式 Phase 1 同时播放（已由 UI 自行计时）
  const emotionResult = await visionService.analyzeEmotion(imageBase64, localHint);
  // Step 1 完成 → 通知 UI 进入 Phase 3（打字机准备）
  emit('onStep1Complete', emotionResult);

  // Step 2 开始（立即）
  let monologues;
  try {
    monologues = await monologueService.generateCandidates(emotionResult, 3);
  } catch {
    monologues = { candidates: getOfflineFallback(emotionResult), source: 'offline_fallback' };
  }

  return {
    ...emotionResult,
    monologue: monologues.candidates[0],
    candidates: monologues.candidates,
    monologue_source: monologues.source,
  };
}
```

---

## 6. Vision 情绪分析服务（visionService）— v2.0 更新

### 6.1 主要变更

- **职责缩减**：不再生成独白，仅输出情绪分析结果（monologue 字段恒为 null）
- **图片质量升级**：`detail: "high"`（原 `"low"`），匹配 2048px 高分辨率输入
- **Prompt 更新**：Step 1 专属 System Prompt（见 §9.1）

### 6.2 接口定义（v2.0）

```javascript
// visionService.js（v2.0 更新）

/**
 * Step 1：向 Vision API 发起情绪分析请求（不含独白生成）
 * @param {string} imageBase64
 * @param {LocalDetectionResult|null} localHint
 * @param {boolean} [isMultiEntity=false]
 * @returns {Promise<SnapshotEmotionResult>}
 */
async function analyzeEmotion(
  imageBase64: string,
  localHint?: LocalDetectionResult,
  isMultiEntity?: boolean
): Promise<SnapshotEmotionResult>

// 错误类型（不变）
class ApiError extends Error { statusCode: number }
class TimeoutError extends Error {}
class ParseError extends Error {}
```

### 6.3 API 请求规格（v2.0 变更项）

| 参数 | v1.0 | v2.0 |
|---|---|---|
| `detail` 参数 | `"low"` | **`"high"`** |
| System Prompt | 合并调用（情绪+独白）| **仅情绪分析**（独白字段移除）|
| JSON Schema | 含 `monologue` 字段 | **`monologue` 恒为 null**（由 Step 2 生成）|
| 超时 | 5000ms | 5000ms（不变）|
| 重试策略 | 5xx 重试 1 次 | 5xx 重试 1 次（不变）|

---

## 7. 独白生成服务（monologueService）— v2.0 新增

> 替代并扩展 v1.0 的 llmFallbackService，从降级路径升级为主路径。

### 7.1 职责

- 接收 visionService Step 1 返回的情绪分析结果
- 调用轻量 LLM 生成 3 条候选独白
- 失败时从 OFFLINE_FALLBACK 静态库选取

### 7.2 接口定义

```javascript
// monologueService.js

/**
 * Step 2：根据情绪分析结果生成独白候选
 * @param {SnapshotEmotionResult} emotionResult - Step 1 返回值
 * @param {number} [count=3] - 候选数量
 * @returns {Promise<{ candidates: string[], source: 'llm' | 'offline_fallback' }>}
 */
async function generateCandidates(
  emotionResult: SnapshotEmotionResult,
  count: number = 3
): Promise<{ candidates: string[], source: 'llm' | 'offline_fallback' }>
```

### 7.3 与 v1.0 llmFallbackService 的关系

| 维度 | v1.0 llmFallbackService | v2.0 monologueService |
|---|---|---|
| 角色 | 降级兜底 | **主路径**（Step 2）|
| 触发时机 | Vision 独白字段为空时 | 每次快照都调用 |
| 候选数量 | 1 条 | **3 条** |
| 超时 | 2000ms | **3000ms**（宽松，因是主路径）|
| 失败处理 | 使用 OFFLINE_FALLBACK | **使用 OFFLINE_FALLBACK**（不变）|

---

## 8. 支持服务（v2.0 状态）

### 8.1 networkService.js（不变）

```javascript
function startNetworkMonitor(callbacks: { onOnline?: Function; onOffline?: Function }): void
function stopNetworkMonitor(): void
function isOnline(): boolean
```

### 8.2 throttleService.js → 快照冷却（职责简化）

v2.0 将 throttleService 简化为**单次快照冷却**（防止用户连续误触快门）：

```javascript
// throttleService.js（v2.0 简化版）
const SNAPSHOT_COOLDOWN_MS =
  parseInt(import.meta.env.VITE_SNAPSHOT_COOLDOWN_MS) || 3000;

let lastShotTime = 0;

// 检查是否可以拍照（仪式完成后 3s 冷却）
export function canShootNow(): boolean {
  return Date.now() - lastShotTime >= SNAPSHOT_COOLDOWN_MS;
}

// 记录一次快照（仪式 Reveal 完成时调用）
export function recordShot(): void {
  lastShotTime = Date.now();
}

// 获取冷却剩余时间（供 ShutterButton 倒计时显示）
export function getCooldownRemaining(): number {
  return Math.max(0, SNAPSHOT_COOLDOWN_MS - (Date.now() - lastShotTime));
}

// 重置冷却（切换摄像头后调用）
export function resetCooldown(): void {
  lastShotTime = 0;
}
```

### 8.3 boundingBoxUtils.js（不变）

```javascript
// 功能不变，v2.0 中用于将 Vision API 返回的 bounding_box 转换为屏幕坐标
function toPixelCoords(normalizedBox, screenWidth, screenHeight): PixelBox
function calcBubbleAnchor(pixelBox, bubbleWidth, screenWidth, offsetY?): BubbleAnchor
function getVerticalOverlap(rect1: DOMRect, rect2: DOMRect): number
```

### 8.4 audioService.js（v2.0 新增）

详见 DESIGN_SPEC.md §3.2，此处仅列接口：

```javascript
// src/services/audioService.js
async function preloadSounds(): Promise<void>   // App 挂载时调用
function unlockAudio(): void                    // 首次用户触摸时调用
function playSound(soundId: 'shutter'|'pop', volume?: number): void
```

---

## 9. Vision Prompt 完整内容（v2.0 两步分离）

### 9.1 Step 1：情绪分析 System Prompt（单宠物场景）

```
你是 PetMind 的宠物情感分析专家，专精猫狗情绪读取。
本次任务：仅进行情绪分析，不生成独白（独白由另一系统生成）。

[本地视觉模型预检数据]
已预检到：{cat|dog}（本地置信度 {XX}%）
位置参考：x={0.XX}, y={0.XX}, 宽={0.XX}, 高={0.XX}

分析任务：
1. 聚焦在预检位置附近的宠物
2. 分析面部表情（眼神、耳朵状态、胡须方向——仅猫适用）
3. 分析身体姿态（尾巴、身体弯曲度、四肢张力）
4. 从情绪枚举中选择最匹配的情绪标签
5. 提取宠物视觉气质特征（gaze / posture / expression_quality），供人格分发算法使用（见输出 schema）

情绪标签枚举（必须从以下选择，禁止自创）：
happy | hungry | sleepy | curious | angry | scared | contempt | playful | anxious | unknown

注意：图片以高精度（high detail）传入，请充分利用细节信息提升情绪分析与气质判断的准确率。

输出要求：仅输出合法 JSON（见 schema），禁止 markdown 包裹，禁止额外说明。
```

> 无本地预检时，上下文部分替换为：`[本地预检未锁定宠物种类，请自行判断画面内容]`

### 9.2 Step 1：情绪分析 System Prompt（多实体场景）

```
你是 PetMind 的多实体情感分析专家，能同时识别画面中多个生命体。
本次任务：仅进行情绪和行为分析，不生成任何独白。

分析规则：
- 对每只宠物：从情绪枚举选择最匹配的情绪标签，给出视觉依据
- 对人类：仅识别行为标签，emotion 和 monologue 字段填 null
- 人类行为标签枚举：crying | laughing | teasing | cuddling | ignoring | threatening | unknown_action

反差检测：
- 若人类与宠物情绪形成明显反差（如人哭宠开心），设置 contrast_detected: true
- 生成神锐评（scene_commentary 字段）：第三人称旁白，犀利幽默，20~40字，纪录片解说员口吻
- 禁止人身攻击或歧视性内容

输出要求：仅输出合法 JSON，禁止任何额外包裹或说明。
```

### 9.3 Step 1：JSON Schema（情绪分析输出，v2.0 更新）

```
请严格按以下 JSON schema 输出，字段不得增删：
{
  "scene_type": "solo_pet | multi_pet | pet_with_human | contrast_scene | no_pet",
  "pet_detected": true,
  "is_human_visible": false,
  "frame_quality": "good | blurry | dark",
  "entities": [
    {
      "entity_id": 1,
      "entity_type": "cat | dog | human",
      "breed_hint": "品种字符串，无法判断填 unknown",
      "emotion": "情绪枚举值（human 实体填 null）",
      "confidence": 0.88,
      "reasoning": "中文视觉依据，15字以内",
      "bounding_box": { "x": 0.15, "y": 0.10, "width": 0.45, "height": 0.60 },
      "visual_traits": {
        "gaze": "sharp | dreamy | dull | suspicious | vacant | warm | playful",
        "posture": "confident | relaxed | tense | collapsed | alert | shrinking",
        "expression_quality": "dignified | goofy | melancholic | serene | mischievous | neutral"
      }
    }
  ],
  "contrast_detected": false,
  "contrast_description": null,
  "scene_commentary": null
}
```

> v2.0 新增：`is_human_visible` = entities 数组中是否存在 `entity_type: "human"` 的实体（要求模型显式输出，不依赖派生推算）。
> v2.0 新增：`visual_traits` 字段供人格分发算法（§15 PDA）使用；human 实体的 `visual_traits` 填 `null`。
> v2.0 移除：`monologue` 字段从 Step 1 输出中删除，独白完全由 Step 2 生成。

### 9.4 Step 2：独白生成 System Prompt

> 注意：实际调用时，`{personalityPacket.llm_directive}` 已包含该人格专属的「⚡ 身份覆盖协议」和视界规则，**会完全覆盖下方通用规则**。下方仅为兜底层。

```
【⚡ 人格指令（最高优先级，由 PDA 注入 —— 详见 §15 + COPY_SPEC.md）】
{personalityPacket.llm_directive}

【视界铁律（所有人格适用，不得违反）】
当前视界模式：{viewport_mode}
- solo_pet（画框无人类）：独白只能来源于宠物的即时情绪、可见环境、对镜头的态度。
  ⛔ 严禁提及任何画框外信息（主人状态、时间线、画面之外的事件）。
- human_visible（画框有人类）：宠物可评价画面中可见的人类行为/姿态/表情。
  ⛔ 严禁推断画框外的事件（"你加班多久了""你昨天..."等）。

【字数铁律（绝对不得违反）】
≤ 15个中文字符（含标点）。超出即废，重写。

【兜底创作规则（人格指令未完全覆盖时补充）】
- 第一人称，恰好一句话
- 禁止：AI助手语气（"理解""建议""当然""亲"）、攻击性内容、歧视性内容
- 目标：让看到这张照片的人觉得"对，就是这个"，然后立刻截图

【输出格式】
生成 {count} 条风格有差异的独白候选。仅输出 JSON 数组，禁止额外说明：

["独白候选1", "独白候选2", "独白候选3"]
```

---

## 10. 错误码与处理对照表（v2.0 更新）

| 错误类型 | 错误类 | 触发条件 | v2.0 处理策略 | 用户提示 |
|---|---|---|---|---|
| 模型加载失败 | `Error` | TF.js 初始化异常 | 降级：快门始终可按，取景框无构图辅助色 | 静默 |
| 摄像头权限拒绝 | `DOMException: NotAllowedError` | getUserMedia 被拒 | PermissionSheet（DESIGN_SPEC §2.4）| — |
| 设备无摄像头 | `DOMException: NotFoundError` | 无摄像头 | 自动切至上传模式 | 顶部 info Toast |
| **Step 1 超时** | `TimeoutError` | Vision API > 5s | 仪式中断，退回构图页 | "网络不稳定，请稍后再试" |
| **Step 1 API 错误** | `ApiError` | 4xx/5xx | 仪式中断，退回构图页；5xx 自动重试 1 次 | "识别服务暂时不可用" |
| Step 1 JSON 解析失败 | `ParseError` | 输出格式错误 | Step 1 重试 1 次；失败则退回构图页 | "识别结果异常，请重拍" |
| **Step 2 超时/失败** | — | LLM > 3s 或错误 | 使用 OFFLINE_FALLBACK 静态库降级，**仪式正常 Reveal** | 静默（气泡照常弹出）|
| 无宠物检测 | — | `pet_detected=false` | 退回构图页，提示重拍 | "这张没拍到宠物，再试一次~" |
| 画面质量差 | — | `frame_quality=blurry/dark` | 正常 Reveal，成果页顶部 QualityWarningBanner | "画面有点模糊哦" |
| 置信度不足 | — | `confidence < 0.65` | 显示 unknown 情绪 + 🌀 Emoji | 独白正常显示 |
| 网络断开 | — | `navigator.onLine=false` | 仪式照常，Step 1/2 跳过，直接使用离线库 | 📴 OnlineStatusPill |
| 快照冷却中 | — | `canShootNow()=false` | ShutterButton 显示冷却倒计时，拦截点击 | "Xs 后可再拍" |

---

## 11. 环境变量规范（v2.0 更新）

```bash
# ============================================================
# PetMind .env 配置（绝不提交到 git，参考 .env.example）
# ============================================================

# Vision 识别模型（云端 Step 1）
VITE_VISION_API_KEY=              # 必填：视觉大模型 API Key
VITE_VISION_API_BASE_URL=https://api.openai.com/v1
VITE_VISION_MODEL=gpt-4o          # 支持 gpt-4o / claude-opus-4-6

# LLM 独白生成（Step 2，可复用 Vision API Key）
VITE_LLM_API_KEY=                 # 留空则自动使用 VITE_VISION_API_KEY
VITE_LLM_MODEL=gpt-4o-mini        # 轻量模型，仅生成文字，降低成本

# 快照识别参数
VITE_VISION_TIMEOUT_MS=5000           # Step 1 Vision API 超时
VITE_LLM_TIMEOUT_MS=3000             # Step 2 LLM 独白生成超时
VITE_MONOLOGUE_CANDIDATES=3          # Step 2 生成候选数量
VITE_CONFIDENCE_THRESHOLD=0.65       # 云端情绪置信度阈值
VITE_SNAPSHOT_COOLDOWN_MS=3000       # 快照完成后快门冷却时间

# 图片质量（v2.0 升级）
VITE_MAX_IMAGE_LONG_EDGE_PX=2048     # 截帧长边上限（↑ 原为 1024）
VITE_MAX_IMAGE_SIZE_KB=1536          # 压缩大小上限（↑ 原为 800）

# 本地模型参数（构图辅助用）
VITE_LOCAL_CONFIDENCE_THRESHOLD=0.50 # 触发构图辅助的最低置信度
VITE_LOCAL_INFERENCE_INTERVAL_MS=100 # 本地推理间隔（10fps）
VITE_MIN_PET_AREA_RATIO=0.08         # 触发 vf_ready 的最小宠物面积占比
```

---

## 12. 成本估算（v2.0 两步调用）

### 12.1 单次快照成本（GPT-4o + GPT-4o-mini）

#### Step 1（Vision API，high detail 模式）

| 项目 | Token/图片 | 单价 | 费用 |
|---|---|---|---|
| 图片输入（high detail，2048px）| ~765 tokens | $5/1M | $0.00383 |
| 文字输入（system prompt ~280 tokens）| ~280 tokens | $5/1M | $0.00140 |
| 文字输出（JSON 情绪结果 ~150 tokens）| ~150 tokens | $15/1M | $0.00225 |
| **Step 1 合计** | — | — | **≈ $0.0075** |

> 注：high detail 模式相比 low detail（$0.00043）token 成本显著提升，换取更高的情绪识别精度。

#### Step 2（LLM，文字生成）

| 项目 | Token | 单价 | 费用 |
|---|---|---|---|
| 文字输入（system + 情绪上下文 ~200 tokens）| ~200 tokens | $0.15/1M | $0.00003 |
| 文字输出（3条独白 × 30字 ≈ 120 tokens）| ~120 tokens | $0.60/1M | $0.00007 |
| **Step 2 合计** | — | — | **≈ $0.0001** |

#### 单次快照总成本

| 路径 | 费用 | 触发概率 |
|---|---|---|
| 正常路径（Step 1 + Step 2）| **≈ $0.0076** | ~92% |
| Step 2 降级（Step 1 成功 + OFFLINE_FALLBACK）| **≈ $0.0075** | ~6% |
| 全离线（OFFLINE_FALLBACK）| **$0** | ~2% |

### 12.2 用户日成本估算（快照模式）

| 用户类型 | 日拍张数 | 日费用 | 月费用 |
|---|---|---|---|
| 重度用户 | 20 张 | ~$0.15 | ~$4.50 |
| 普通用户 | 8 张 | ~$0.06 | ~$1.80 |
| 轻度用户 | 3 张 | ~$0.02 | ~$0.68 |

> v2.0 对比 v1.0（实时模式）成本分析：
>
> | 对比项 | v1.0 实时（5min 普通用户）| v2.0 快照（8张/日）|
> |---|---|---|
> | 日调用次数 | ~40~60 次（智能截帧）| ~8 次（用户主动）|
> | 单次成本 | ~$0.005（low detail）| ~$0.0076（high detail）|
> | 日总成本 | ~$0.20~0.30 | ~$0.06 |
> | **节省比例** | — | **约 70~80%** |
>
> 快照模式因用户主动触发，调用次数大幅减少，即使单次成本因 high detail 升高，总成本仍大幅降低。

### 12.3 降级路径成本

| 路径 | 模型 | 单次费用 |
|---|---|---|
| 主路径（Step 1 Vision）| GPT-4o（high detail）| ~$0.0075 |
| 主路径（Step 2 独白）| GPT-4o-mini | ~$0.0001 |
| 降级路径（Step 2 离线）| 无 | $0 |
| 全离线路径 | 无 | $0 |

---

## 13. 本地模型降级策略（TF.js 加载失败）

v2.0 降级影响范围已大幅缩小（本地模型仅负责构图辅助）：

| 功能 | 正常模式 | 降级模式 |
|---|---|---|
| 取景框状态色 | 本地模型实时判断（< 100ms）| 取景框保持白色，**快门始终可按** |
| 构图提示文案 | 实时更新 | 固定显示"调整好角度后按下快门" |
| Phase 2 聚焦标注 | 基于本地 bbox 缓存 | 无聚焦标注 |
| Phase 2 文案种类 | 按猫/狗/通用智能切换 | 固定显示通用文案 |
| 快门触发 | 不影响（用户始终可手动触发）| 不影响 |
| 云端识别 | 不影响 | 不影响（Step 1/2 正常进行）|

降级触发：`localDetectionService.on('onModelError', () => uiStore.setLocalModelFailed(true))`

---

## 14. 模块依赖关系与文件清单（v2.0）

```
src/
├── services/
│   ├── localDetectionService.js   ✅ 保留（职责：构图辅助推理）
│   ├── compositionService.js      🆕 新增（职责：构图状态计算）
│   ├── cameraService.js           ✅ 保留 + 更新（2048px / quality 0.90）
│   ├── snapshotService.js         🆕 新增（职责：两步调用编排）
│   ├── visionService.js           ✅ 保留 + 更新（Step 1：情绪分析 only）
│   ├── monologueService.js        🆕 新增（Step 2：独白生成，替代 llmFallbackService）
│   ├── networkService.js          ✅ 保留（不变）
│   ├── throttleService.js         ✅ 保留 + 简化（快照冷却）
│   ├── audioService.js            🆕 新增（快门音效 + 气泡音效）
│   ├── personalityService.js      🆕 新增（人格分发算法 PDA，见 §15）
│   ├── llmFallbackService.js      ⚠️ 已被 monologueService 替代，保留作参考
│   └── frameSelectionService.js   ⚠️ 已废弃，保留作历史参考，不再引入
├── utils/
│   └── boundingBoxUtils.js        ✅ 保留（不变）
└── constants/
    ├── visionPrompts.js            ✅ 保留 + 更新（拆分两步 Prompt + visual_traits schema）
    ├── promptConfig.js             ⏳ 待文案师产出（OFFLINE_FALLBACK + 品种人格 Few-shot 库）
    └── uiCopy.js                   ⏳ 待文案师产出（UI 引导文案）
```

---

## 15. 人格分发算法（Personality Dispatch Algorithm, PDA）

> **设计缘起（三方联合评估，2026-02-21）**：快照模式中每张照片都是用户精心构图的"作品"，应获得个性化灵魂独白，而非通用模板文案。PDA 解决三个核心问题：①未知品种兜底、②视觉特征驱动人格、③品种与情绪冲突时的"反差萌"处理。

### 15.1 三条铁律

| 优先级 | 铁律 | 含义 |
|---|---|---|
| 1 | **情绪决定说什么** | `emotion` 永远是独白内容的基础，任何风格修饰都不能让独白与 emotion 完全脱节 |
| 2 | **反差优于平庸** | 品种腔调与情绪的冲突（HIGH）比正向共振（AMPLIFY）产出更高传播价值，优先触发 |
| 3 | **品种/视觉决定怎么说** | voice_preset 和 style_modifiers 决定语气、腔调、用词风格，不决定内容 |

### 15.2 品种人格花名册（Breed Persona Roster）

> 文案师 `/copy` 阶段须为每个 `voice_preset` 编写 ≥3 条 Few-shot 示例独白。
> Dev 模糊匹配策略：Levenshtein 相似度 ≥ 0.65，或目标字符串包含关键词子串，取任意命中即可。

#### 🐱 猫系花名册

| 品种关键词（模糊匹配用）| voice_preset | 人格简述 | 基础情绪倾向 |
|---|---|---|---|
| 英短 / 美短 / British Shorthair / Exotic / 苏格兰折耳 | `aristocrat` | 冷漠贵族：一切都与我无关，除了我的尊严 | contempt, sleepy |
| 暹罗 / Siamese / 重点色 / 东方短毛 / Oriental | `drama_queen` | 话痨戏精：一件小事引发一场大戏 | anxious, playful |
| 布偶 / Ragdoll / 缅因 / Maine Coon / 挪威森林 | `gentle_giant` | 温柔巨婴：体型大但心理脆弱，随时需要拥抱 | happy, sleepy |
| 橘猫 / 虎斑 / tabby / orange cat | `foodie_philosopher` | 吃货哲学家：一切问题的答案都是吃 | hungry, happy |
| 无毛 / Sphynx / 斯芬克斯 / Devon Rex / Peterbald | `alien_visitor` | 星际来客：你们人类的世界很奇怪，但本使者在观察 | curious, contempt |
| 波斯 / Persian / 金吉拉 / Chinchilla / 喜马拉雅 | `palace_elder` | 宫廷遗老：见证过太多，现在只想静静 | sleepy, contempt |
| **其他 / unknown / 混血** | **`wandering_sage`** | **通用猫：流浪哲人**（见 §15.4）| curious |

#### 🐶 狗系花名册

| 品种关键词（模糊匹配用）| voice_preset | 人格简述 | 基础情绪倾向 |
|---|---|---|---|
| 哈士奇 / Husky / Siberian | `chaos_agent` | 混沌代理人：破坏力 MAX，情绪极不稳定，沙雕巅峰 | playful, happy |
| 萨摩耶 / Samoyed | `snow_sweetheart` | 冰雪暖男：温柔版混沌，能治愈一切，但也能把一切弄乱 | happy, playful |
| 柴犬 / Shiba / 秋田 / Akita / 北海道 | `tsundere_samurai` | 傲娇武士：绝不轻易示好，但在乎一切，傲娇破防瞬间最可爱 | contempt, angry |
| 金毛 / Golden Retriever / 拉布拉多 / Labrador | `sunshine_ambassador` | 阳光大使：世界上没有坏事，只有还没学会接受的事 | happy, curious |
| 边境牧羊犬 / Border Collie | `overachiever` | 学霸焦虑症：每件事都要做到最好，包括发呆 | anxious, curious |
| 法斗 / French Bulldog / 英斗 / British Bulldog | `urban_philosopher` | 都市哲学家：城市的浮沉让我看透了很多，但我还是要出去溜达 | sleepy, contempt |
| 贵宾 / 泰迪 / Poodle | `refined_intellectual` | 精致知识分子：我不是势利，我只是有品味 | contempt, curious |
| 柯基 / Corgi / Welsh Corgi | `royal_couch_potato` | 皇室肥宅：腿短但志气高，永远在追却哪里也到不了 | playful, happy |
| 博美 / Pomeranian / 吉娃娃 / Chihuahua | `micro_tyrant` | 迷你暴君：体型不等于胆量，本皇的领地寸草不让 | angry, contempt |
| **其他 / unknown / 混血** | **`energetic_citizen`** | **通用狗：元气市民**（见 §15.4）| happy |

### 15.3 通用人格定义（Universal Persona）

> 当品种匹配失败时的优雅降级。**不是平庸模板，而是完整独立的人格**。

#### 🐱 流浪哲人（wandering_sage）

| 维度 | 规格 |
|---|---|
| 核心气质 | 见过世面的神秘主义者，对人类世界有一套自己的解读，经常语出惊人但拒绝解释 |
| 口癖 | 喜用"其实"和"罢了"，说一半然后停顿，让对方自行脑补 |
| 句式 | 短句 + 省略号 + 转折，如："……也罢。" |
| 情绪处理 | 任何情绪都能用哲学托底，绝不崩人设 |
| 示例独白 | `"其实我早就知道了。罢了。"` / `"存在本身即是谜。"` / `"人间值得，主要因为今天阳光好。"` |

#### 🐶 元气市民（energetic_citizen）

| 维度 | 规格 |
|---|---|
| 核心气质 | 热情的普通人，没有品种刻板印象，但对生活有真实激情，容易被细节感动 |
| 口癖 | 喜用感叹号，情绪跳跃快，先感叹后发现 |
| 句式 | "哇！[观察]……原来[意外结论]！" |
| 情绪处理 | 任何情绪都能迅速找到阳光面，绝不内耗 |
| 示例独白 | `"今天又是元气满满的一天！就是不知道为什么。"` / `"它看了我一眼，我的人生就完整了。（它是路边的松鼠）"` |

### 15.4 视觉气质修饰符映射表

```javascript
// src/services/personalityService.js 中的常量
const TRAIT_MODIFIERS = {
  gaze: {
    sharp:      { effect: 'more_cutting',     desc: '独白更犀利，多反问句，少感叹号' },
    dreamy:     { effect: 'more_abstract',    desc: '独白更飘渺，多省略号，有发呆感' },
    dull:       { effect: 'deadpan',          desc: '独白 deadpan，一本正经说废话' },
    suspicious: { effect: 'paranoid_wit',     desc: '独白带阴谋论风格，但是搞笑的' },
    vacant:     { effect: 'absent_minded',    desc: '独白有点跑题，思绪突然断开' },
    warm:       { effect: 'more_tender',      desc: '独白多一份温度，减少毒舌' },
    playful:    { effect: 'more_mischievous', desc: '独白俏皮，可加自问自答' },
  },
  posture: {
    confident:  { effect: 'amplify_voice',    desc: '放大品种主导气质，更霸气' },
    relaxed:    { effect: 'more_chill',       desc: '独白节奏放缓，多"嗯~""好吧"' },
    tense:      { effect: 'existential',      desc: '独白出现存在主义焦虑成分' },
    collapsed:  { effect: 'self_deprecating', desc: '品种人格在"露怯"，加自嘲元素' },
    alert:      { effect: 'hypervigilant',    desc: '独白充满警觉，多"等等""什么情况"' },
    shrinking:  { effect: 'vulnerable',       desc: '减少毒舌，增加一丝脆弱感' },
  },
  expression_quality: {
    dignified:   { effect: 'raise_register',  desc: '措辞更正式，用词书面，可用"吾""尔"' },
    goofy:       { effect: 'lower_register',  desc: '降低调性，增加"哎""啊""嗷嗷嗷"语气词' },
    melancholic: { effect: 'wistful',         desc: '独白带一丝哲学和淡淡遗憾' },
    serene:      { effect: 'zen',             desc: '独白禅意，与品种激烈感形成对比' },
    mischievous: { effect: 'sly',             desc: '独白有小心机，像在算计什么' },
    neutral:     { effect: 'none',            desc: '无特殊修饰' },
  },
};
```

### 15.5 反差萌检测矩阵

> `HIGH` = 触发反差萌模式（品种腔调保留，但在表达反差情绪时自然"破防"）
> `AMPLIFY` = 品种与情绪正向共振，直接放大
> `NEUTRAL` = 标准混合，无特殊处理

| voice_preset ↓ \ emotion → | happy | hungry | sleepy | curious | angry | scared | contempt | playful | anxious |
|---|---|---|---|---|---|---|---|---|---|
| `aristocrat` 冷漠贵族 | HIGH | AMPLIFY | AMPLIFY | NEUTRAL | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | NEUTRAL |
| `drama_queen` 话痨戏精 | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | AMPLIFY | AMPLIFY | NEUTRAL | AMPLIFY | AMPLIFY |
| `gentle_giant` 温柔巨婴 | AMPLIFY | AMPLIFY | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | AMPLIFY | AMPLIFY |
| `foodie_philosopher` 吃货哲学家 | AMPLIFY | AMPLIFY | NEUTRAL | NEUTRAL | **HIGH** | NEUTRAL | NEUTRAL | NEUTRAL | **HIGH** |
| `alien_visitor` 星际来客 | NEUTRAL | **HIGH** | NEUTRAL | AMPLIFY | NEUTRAL | NEUTRAL | AMPLIFY | NEUTRAL | NEUTRAL |
| `palace_elder` 宫廷遗老 | NEUTRAL | NEUTRAL | AMPLIFY | NEUTRAL | NEUTRAL | **HIGH** | AMPLIFY | **HIGH** | NEUTRAL |
| `wandering_sage` 流浪哲人 | NEUTRAL | NEUTRAL | NEUTRAL | AMPLIFY | NEUTRAL | NEUTRAL | AMPLIFY | NEUTRAL | NEUTRAL |
| `chaos_agent` 混沌代理人 | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** |
| `snow_sweetheart` 冰雪暖男 | AMPLIFY | AMPLIFY | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | AMPLIFY | NEUTRAL |
| `tsundere_samurai` 傲娇武士 | **HIGH** | NEUTRAL | NEUTRAL | NEUTRAL | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | NEUTRAL |
| `sunshine_ambassador` 阳光大使 | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | **HIGH** | **HIGH** | AMPLIFY | NEUTRAL |
| `overachiever` 学霸焦虑症 | NEUTRAL | NEUTRAL | **HIGH** | AMPLIFY | NEUTRAL | AMPLIFY | NEUTRAL | NEUTRAL | AMPLIFY |
| `urban_philosopher` 都市哲学家 | NEUTRAL | NEUTRAL | AMPLIFY | AMPLIFY | NEUTRAL | NEUTRAL | AMPLIFY | **HIGH** | NEUTRAL |
| `royal_couch_potato` 皇室肥宅 | AMPLIFY | AMPLIFY | AMPLIFY | NEUTRAL | NEUTRAL | NEUTRAL | **HIGH** | AMPLIFY | **HIGH** |
| `micro_tyrant` 迷你暴君 | NEUTRAL | AMPLIFY | **HIGH** | NEUTRAL | AMPLIFY | NEUTRAL | AMPLIFY | **HIGH** | NEUTRAL |
| `refined_intellectual` 精致知识分子 | NEUTRAL | **HIGH** | NEUTRAL | AMPLIFY | NEUTRAL | **HIGH** | AMPLIFY | NEUTRAL | NEUTRAL |
| `energetic_citizen` 元气市民 | AMPLIFY | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | AMPLIFY | **HIGH** | AMPLIFY | NEUTRAL |

> **反差萌破防写法示例**（`chaos_agent` + `sleepy`）：
> ❌ 错误A（丢人设）：`"细雨霏霏，疲倦不堪，我只想睡觉。"` — 这是英短，不是二哈
> ❌ 错误B（无视情绪）：`"哎呀哎呀！今天也元气满满！！"` — 逃避型处理
> ✅ 正确（反差萌）：`"我今天……好像有点困？（静默）不对！！我不能困！！（但是眼皮好重）"` — 混沌腔调试图对抗困意，强行破防

### 15.6 算法伪代码

```javascript
// src/services/personalityService.js

function PersonalityDispatch(pdaInput) {
  const { entityType, breedHint, emotion, visualTraits } = pdaInput;

  // Step A: 品种 → voice_preset（模糊匹配）
  const matchResult = fuzzyMatchBreed(breedHint, BREED_ROSTER[entityType]);
  const voicePreset = (matchResult.score >= 0.65)
    ? matchResult.preset
    : UNIVERSAL_FALLBACK[entityType];  // 'wandering_sage' 或 'energetic_citizen'

  // Step B: 视觉特征 → style_modifiers（叠加修饰，不覆盖 voice）
  const styleModifiers = [
    TRAIT_MODIFIERS.gaze[visualTraits.gaze]?.effect,
    TRAIT_MODIFIERS.posture[visualTraits.posture]?.effect,
    TRAIT_MODIFIERS.expression_quality[visualTraits.expression_quality]?.effect,
  ].filter(m => m && m !== 'none');

  // Step C: 反差检测
  const contrastLevel = CONTRAST_MATRIX[voicePreset]?.[emotion] ?? 'NEUTRAL';
  const isContrastMode = contrastLevel === 'HIGH';
  const isAmplifyMode  = contrastLevel === 'AMPLIFY';

  // Step D: 组装 llm_directive（注入 Step 2 System Prompt）
  const voiceDesc = VOICE_DESCRIPTIONS[voicePreset];
  let directive = `你扮演一只${voiceDesc}的宠物。`;
  directive += `\n当前情绪：${emotion}。独白必须围绕此情绪展开，不可回避。`;

  if (isContrastMode) {
    directive += `\n⚠️ 反差模式：当前情绪与你的一贯人设明显冲突。`;
    directive += `\n请用你的人设腔调去"强行"表达这种不典型情绪，`;
    directive += `\n让人设在表达过程中自然"破防"，制造反差笑点。`;
  } else if (isAmplifyMode) {
    directive += `\n✨ 共振模式：当前情绪与你的人设高度契合，请充分放大你的人格特质。`;
  }

  if (styleModifiers.length > 0) {
    const modDesc = styleModifiers.map(m => MODIFIER_DESCRIPTIONS[m]).join('；');
    directive += `\n视觉气质修饰：${modDesc}。请在独白中自然体现。`;
  }

  return {
    voice_preset:   voicePreset,
    emotion_content: emotion,
    style_modifiers: styleModifiers,
    contrast_mode:   isContrastMode,
    amplify_mode:    isAmplifyMode,
    llm_directive:   directive,
  };
}
```

### 15.7 personalityService.js 接口定义

```javascript
// src/services/personalityService.js

/**
 * 执行人格分发算法，返回 PersonalityPacket
 * 在 snapshotService 中，Step 1 完成后、调用 monologueService 前执行
 */
export function dispatch(pdaInput: PDAInput): PersonalityPacket

/**
 * 品种名模糊匹配（Levenshtein 距离 + 关键词子串包含 双策略）
 * @returns {{ preset: string, score: number }}
 */
export function fuzzyMatchBreed(
  breedHint: string,
  roster: Record<string, string>   // { 关键词 → voice_preset }
): { preset: string; score: number }

/**
 * 获取 voice_preset 的详细中文人格描述字符串（供 llm_directive 组装）
 */
export function getVoiceDescription(voicePreset: string): string

// ── 数据结构 ──

interface PDAInput {
  entityType: 'cat' | 'dog';
  breedHint: string;              // 来自 Step 1 breed_hint 字段
  emotion: EmotionEnum;           // 来自 Step 1 emotion 字段
  visualTraits: {
    gaze: GazeEnum;
    posture: PostureEnum;
    expression_quality: ExpressionQualityEnum;
  };
}

interface PersonalityPacket {
  voice_preset:    string;        // 品种人格 ID 或通用人格 ID
  emotion_content: EmotionEnum;   // 情绪内容
  style_modifiers: string[];      // 视觉气质修饰符数组
  contrast_mode:   boolean;       // true → 反差萌破防模式
  amplify_mode:    boolean;       // true → 品种情绪正向共振
  llm_directive:   string;        // 完整指令字符串，直接注入 Step 2 System Prompt
}
```

### 15.8 调用链集成位置

```javascript
// snapshotService.js 中的调用位置

async function analyzeSnapshot(imageBase64, localHint) {
  // Step 1：情绪分析
  const emotionResult = await visionService.analyzeEmotion(imageBase64, localHint);
  emit('onStep1Complete', emotionResult);

  // ★ PDA：在 Step 1 和 Step 2 之间执行（无额外延迟）
  const firstPet = emotionResult.entities.find(e => e.entity_type !== 'human');
  const personalityPacket = firstPet
    ? personalityService.dispatch({
        entityType:   firstPet.entity_type,
        breedHint:    firstPet.breed_hint,
        emotion:      firstPet.emotion,
        visualTraits: firstPet.visual_traits,
      })
    : null;

  // Step 2：独白生成（注入 PersonalityPacket）
  const monologues = await monologueService.generateCandidates(emotionResult, personalityPacket, 3);

  return { ...emotionResult, ...monologues };
}
```

> PDA 为纯同步计算（O(1) 查表 + 字符串拼接），执行时间 < 1ms，对仪式时序无任何影响。

---

## 16. 视界逻辑规则（Viewport Logic Rule）

> **设计来源（老板最终裁定，2026-02-21）**：宠物只能"看到"画框内的信息。AI 严禁凭空捏造画框外的场景、时间线、主人状态。

### 16.1 视界模式路由

| `is_human_visible` | `viewport_mode` | 独白素材来源 | 禁止内容 |
|---|---|---|---|
| `false` | `solo_pet` | 宠物自身情绪、可见即时环境、对镜头的态度 | 任何画框外信息；时间线推断；主人状态猜测 |
| `true` | `human_visible` | 宠物情绪 + 画面中可见的人类行为/姿态/表情 | 画框外事件；不可见的时间跨度推断 |

### 16.2 `snapshotService.js` 集成点

```javascript
// Step 1 返回后，读取 is_human_visible 决定 Step 2 的视界模式
const viewportMode = emotionResult.is_human_visible ? 'human_visible' : 'solo_pet';

// 注入 monologueService
const monologues = await monologueService.generateCandidates(
  emotionResult,
  personalityPacket,
  viewportMode,   // ← 新增参数
  3
);
```

### 16.3 违规判定（由 promptConfig.js 的 few-shot 训练强化）

**以下输出为视界违规，Dev 可通过后处理检测关键词拦截：**

```javascript
// 视界违规关键词（画框外时间推断）
const VIEWPORT_VIOLATION_HINTS = [
  '你已经', '你今天', '你昨天', '你刚才', '你一直',
  '加班多久', '等了多久', '今晚', '好几个小时',
];
```

> 违规检测为辅助手段，根本防线是 promptConfig.js 中每个人格的「⚡ 身份覆盖协议」对视界规则的内嵌约束。
