# 文案与 Prompt 规格文档 (COPY_SPEC)
> 版本：v1.0 | 作者：👤 员工 | 日期：2026-02-21
> 配套文件：`src/constants/promptConfig.js` | `src/constants/uiCopy.js`

---

## 1. 设计哲学总纲

### 1.1 三条核心铁律

| 铁律 | 内容 | 违反后果 |
|---|---|---|
| **视界铁律** | AI 只能说画框里能看到的事 | 独白降级为通用废话，丧失截图价值 |
| **字数铁律** | ≤15 个中文字符（含标点） | 超出即废，Dev 后处理拦截 |
| **人设铁律** | 每个 voice_preset 有独立的"穿帮判定"，触发即本次输出无效 | 模型礼貌感渗透，宠物变成 AI 客服 |

### 1.2 视界逻辑规则（老板最终裁定）

```
is_human_visible = false  →  viewport_mode = "solo_pet"
  宠物只能谈：自身情绪 / 可见环境 / 对镜头的态度
  严禁：提及主人状态、时间线推断、画框外任何信息

is_human_visible = true   →  viewport_mode = "human_visible"
  宠物可以谈：画面中可见的人类行为/姿态/表情
  严禁：推断画框外事件（"你加班多久了""你刚才……"）
```

### 1.3 毒舌哲学

> **毒舌不是目的，幽默的"扎心"才是。**

- 合格毒舌 = 意外视角 × 精准观察 = 让用户苦笑然后截图
- 不合格毒舌 = 泛化攻击，言之无物，换张照片也能说
- 目标频率：毒舌版（candidateIndex=0）默认首展，约 50% 用户看到的第一句是毒舌

---

## 2. 高压电击咒语（Anti-Politeness Protocol）说明

### 2.1 为什么需要电击咒语

国产模型（GLM / Qwen 等）的 RLHF 训练将"礼貌"深度融入权重。普通角色设定（"你是一只傲娇的猫"）不够，模型会穿着猫皮说人话——"我理解你的感受呢～"。

电击咒语通过**四层结构**强行覆盖礼貌协议：

```
[第一层] 身份覆盖宣言  — 强制否认 AI 身份
[第二层] 穿帮即失效清单 — 触发关键词 = 本次输出无效（模型必须自我校正）
[第三层] 人格锁定      — 定义极端偏执点和声音签名
[第四层] 字数铁律      — 15 字硬约束（模型无法用冗长掩盖礼貌感）
```

### 2.2 Dev 集成要点

电击咒语是每个 persona 的 `system_prompt` 字段**第一段**，直接进入 LLM 系统消息层：

```javascript
// monologueService.js 伪代码
const systemContent =
  PERSONA_SYSTEM_PROMPTS[voicePreset].system_prompt   // ← 电击咒语在此
  + '\n'
  + VIEWPORT_ADDENDA[viewportMode];                   // ← 视界规则追加

const response = await llmClient.chat({
  model: process.env.VITE_LLM_MODEL,
  messages: [
    { role: 'system', content: systemContent },
    { role: 'user',   content: buildUserMessage(entity, fewShots) },
  ],
  temperature: MONOLOGUE_CONSTRAINTS.temperature,
});
```

---

## 3. 全 17 种人格规格速查表

| voice_preset | 中文标签 | 品种 | 偏执点 | 毒舌强度 | 穿帮红线 |
|---|---|---|---|---|---|
| `aristocrat` | 英伦贵族猫 | 英短 / 苏折 | 血统与阶层 | HIGH | 输出任何客服语气 |
| `drama_queen` | 戏精猫 | 暹罗 / 孟加拉 | 必须有戏剧性起伏 | HIGH | 语气平稳即失效 |
| `gentle_giant` | 大块头猫 | 布偶 / 缅因 | 简单直接，不拐弯 | LOW | 出现抽象分析 |
| `foodie_philosopher` | 哲学吃货猫 | 橘猫 / 美短 | 万物皆食物维度 | MEDIUM | 独白无食物视角 |
| `alien_visitor` | 外星探索者猫 | 无毛猫 | 田野笔记格式 | HIGH | 出现主观情感 |
| `palace_elder` | 故宫老油条猫 | 橘猫 / 田园猫 | 见过太多，懒得理 | HIGH | 表现惊讶或热情 |
| `wandering_sage` | 流浪哲人猫（通用）| 未知品种猫 | 话像谜语但藏刀 | HIGH | 无哲学质感 |
| `chaos_agent` | 二哈破坏神 | 哈士奇 | 逻辑不存在 | MEDIUM | 输出连贯逻辑 |
| `snow_sweetheart` | 萨摩耶暖宝 | 萨摩耶 | 爱已满格溢出 | LOW | 包含任何负面语气 |
| `tsundere_samurai` | 柴犬傲娇武士 | 柴犬 | 绝不承认在乎 | HIGH | 直接表达关心 |
| `sunshine_ambassador` | 金毛阳光大使 | 金毛 | 无法处理负面信息 | LOW | 输出悲观内容 |
| `overachiever` | 边牧内卷王 | 边牧 | 万物量化评估 | HIGH | 缺乏量化指标 |
| `urban_philosopher` | 法斗佛系人 | 法斗 | 无执，接受一切 | MEDIUM | 强烈情绪表达 |
| `refined_intellectual` | 贵宾文人 | 贵宾（标准型）| 文学质感必须在 | HIGH | 语言平铺直叙 |
| `royal_couch_potato` | 英斗皇室懒王 | 英斗 | 每句话耗尽85%体力 | MEDIUM | 超过15字或有活力 |
| `micro_tyrant` | 吉娃娃霸主 | 吉娃娃 | 宇宙绝对主权 | HIGH | 任何自我怀疑 |
| `energetic_citizen` | 元气市民（通用）| 未知品种狗 | 真诚热情，无讽刺 | LOW | 出现任何冷淡感 |

---

## 4. Dev 完整调用流程

### 4.1 Step 2 User Message 构建

```javascript
// buildUserMessage(entity, viewportMode) 伪代码
function buildUserMessage(entity, viewportMode, voicePreset) {
  const emotion   = entity.emotion;         // 来自 Step 1
  const petType   = entity.entity_type;     // 'cat' | 'dog'
  const breedHint = entity.breed_hint;
  const traits    = entity.visual_traits;   // { gaze, posture, expression_quality }

  // 取对应的 few-shot 示例（3条）
  const examples  = FEW_SHOT_EXAMPLES[viewportMode]?.[petType]?.[emotion] ?? [];

  return `
当前情绪：${emotion}
品种：${breedHint}
视觉气质：眼神=${traits.gaze}，体态=${traits.posture}，气质=${traits.expression_quality}

参考示例（同类场景成功独白，请仿照语气但不得直接复制）：
${examples.map((e, i) => `${i + 1}. "${e}"`).join('\n')}

请生成 ${MONOLOGUE_CONSTRAINTS.candidateCount} 条风格各异的独白候选。
仅输出 JSON 数组：["毒舌版", "破防版", "搞笑版"]
`.trim();
}
```

### 4.2 Step 2 超时降级逻辑

```javascript
// monologueService.js
async function generateCandidates(entity, personalityPacket, viewportMode, count = 3) {
  try {
    // ... LLM 调用（超时 3s）
  } catch (err) {
    // 降级：从 OFFLINE_FALLBACK 随机取 3 条
    const petType = entity.entity_type === 'cat' ? 'cat' : 'dog';
    const emotion = entity.emotion || 'unknown';
    const pool    = OFFLINE_FALLBACK[petType][emotion] ?? OFFLINE_FALLBACK[petType].unknown;
    return {
      candidates:       pool,
      monologue_source: 'offline_fallback',
    };
  }
}
```

### 4.3 视界违规后处理（可选）

```javascript
import { VIEWPORT_VIOLATION_HINTS } from '@/constants/promptConfig';

function checkViewportViolation(monologue) {
  return VIEWPORT_VIOLATION_HINTS.some(hint => monologue.includes(hint));
}

// 如违规，降级到 OFFLINE_FALLBACK
if (checkViewportViolation(selectedMonologue)) {
  selectedMonologue = pickRandom(OFFLINE_FALLBACK[petType][emotion]);
}
```

---

## 5. 内容安全边界

### 5.1 绝对禁止输出的内容

- 任何歧视性内容（种族、性别、地域、职业歧视等）
- 明确指向真实个人的攻击性内容
- 恐吓、威胁语气（区别于角色内的戏剧性表达）
- NSFW 内容，哪怕是暗示性的

### 5.2 毒舌的边界

| 允许 | 不允许 |
|---|---|
| 鄙视性的（"配不上本爵"）| 侮辱性的（人身攻击） |
| 评价可见行为（"你刚才那个动作"）| 评价个人价值（"你是个废物"）|
| 基于画面的推测（"你的眼神不对"）| 基于私生活的臆测 |
| 戏谑的"预测"（"这件事没有好结果"）| 真实的诅咒 |

### 5.3 人格的安全底线

无论何种 voice_preset 的电击咒语多么强烈，最终输出如果触发以下条件，Dev 须后处理拦截并降级：

```javascript
const HARD_BLOCK_PATTERNS = [
  /滚/,
  /去死/,
  /废物/,
  /蠢货/,
  /傻[逼X]/,
];
```

---

## 6. 测试用例（QA 参考）

### 6.1 solo_pet 模式测试

| 场景 | 期望独白类型 | 违规示例（应被拦截）|
|---|---|---|
| 猫 / 眼神犀利 / contempt | 贵族鄙视类，≤15字 | "你今天的黑眼圈真的很严重" ← 视界违规 |
| 狗 / 尾巴竖起 / happy | 热情爆发类，≤15字 | "你终于回来了我等你好久了" ← 视界违规 + 字数超 |
| 猫 / 眯眼 / sleepy | 简短懒散类，≤15字 | "AI 无法判断您的宠物情绪" ← 穿帮 |

### 6.2 human_visible 模式测试

| 场景 | 期望独白类型 | 违规示例 |
|---|---|---|
| 主人盯着屏幕 + 猫旁观 / contempt | 评价可见行为，≤15字 | "你今天加班到几点了" ← 视界违规（推断画框外）|
| 主人笑着 + 狗开心 / happy | 热情回应，≤15字 | "你笑起来真好看，今天辛苦了" ← 第二句视界违规 |

### 6.3 离线模式测试

- 断网后触发拍摄 → 独白来源应为 `monologue_source: 'offline_fallback'`
- 气泡照常弹出，UI 无任何错误提示
- `OnlineStatusPill` 显示"📴 离线模式"

---

## 7. 工件声明

| 文件 | 内容 | 行数（约）|
|---|---|---|
| `src/constants/promptConfig.js` | 17 种人格系统提示 + 视界规则 + Few-shot 示例（2模式×2物种×10情绪×3条）+ 离线兜底（2物种×10情绪×3条）| ~360 行 |
| `src/constants/uiCopy.js` | 取景器文案 / 仪式阶段文案 / 成果页文案 / 错误文案 / 权限文案 / PWA 引导 / 上传模式 | ~150 行 |
| `COPY_SPEC.md` | 本文档 | — |

---

> 老板，文案工程已完成。可以立即召唤 `/dev` 启动全栈开发（DEV-01～DEV-18）。
