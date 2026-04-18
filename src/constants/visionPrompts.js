/**
 * Vision 模型提示词常量
 * 所有 Prompt 均为生产级别，修改前请告知 AI 工程师和文案师
 * 设计原则：传入本地检测上下文，帮助云端模型快速聚焦，减少 token 消耗
 */

/**
 * 构建单宠物场景的 Vision System Prompt
 * 将本地模型的预检结果作为上下文传入，提升云端识别速度和准确率
 *
 * @param {'cat'|'dog'|'unknown'} petTypeHint - 本地模型预检结果
 * @param {number} localConfidence - 本地置信度 0.0-1.0
 * @param {object|null} bboxHint - 本地检测到的 bounding box（归一化坐标）
 * @returns {string} System Prompt 字符串
 */
export function buildSoloPetPrompt(
  petTypeHint = 'unknown',
  localConfidence = 0,
  bboxHint = null
) {
  // 置信度足够高时提供精确上下文，否则让云端模型自行判断
  const hasReliableHint = petTypeHint !== 'unknown' && localConfidence >= 0.60;
  const petLabel = petTypeHint === 'cat' ? '猫' : petTypeHint === 'dog' ? '狗' : '宠物';

  const contextSection = hasReliableHint
    ? `[本地视觉模型预检数据]
已预检到：${petLabel}（本地置信度 ${Math.round(localConfidence * 100)}%）${
        bboxHint
          ? `\n位置参考：x=${bboxHint.x.toFixed(2)}, y=${bboxHint.y.toFixed(2)}, 宽=${bboxHint.width.toFixed(2)}, 高=${bboxHint.height.toFixed(2)}`
          : ''
      }

请聚焦在预检位置附近的宠物进行分析。`
    : `[本地预检未锁定宠物种类，请自行判断画面内容]`;

  return `你是 PetMind 的情感分析专家，专精猫狗情绪读取与拟人独白创作。

${contextSection}

分析任务（Step 1 情绪与气质分析，独白由后续 Step 2 独立生成）：
1. 分析宠物面部表情（眼神、耳朵状态、胡须方向——仅猫适用）
2. 分析身体姿态（尾巴、身体弯曲度、四肢张力）
3. 从下方情绪枚举中选择最匹配的情绪标签
4. 识别宠物品种（中文或英文品种名，无法判断填 unknown）
5. 提取视觉气质标签（gaze / posture / expression_quality，必须从各自枚举值中选择一项）

情绪标签枚举（必须从以下选择，禁止自创）：
happy | hungry | sleepy | curious | angry | scared | contempt | playful | anxious | unknown

视觉气质枚举（visual_traits，每个字段必须填写）：
- gaze（眼神）：sharp | dreamy | dull | suspicious | vacant | warm | playful
- posture（体态）：confident | relaxed | tense | collapsed | alert | shrinking
- expression_quality（气质）：dignified | goofy | melancholic | serene | mischievous | neutral

输出要求：仅输出以下格式的合法 JSON，禁止 markdown 代码块包裹，禁止任何额外说明文字。`;
}

/**
 * 构建多实体 / 人宠互动场景的 Vision System Prompt（P1 功能）
 * 支持：双宠物对话、人宠互动、对比场景神锐评
 * @returns {string}
 */
export function buildMultiEntityPrompt() {
  return `你是 PetMind 的多实体情感分析专家，能同时解读画面中多个生命体的情绪与互动关系。

分析规则：
- 对每只宠物：分析情绪（从枚举选择），生成第一人称独白（15-30字，同单宠物风格规则）
- 对人类：仅识别行为标签，monologue 字段填 null（人类不生成独白）
- 人类行为标签枚举：crying | laughing | teasing | cuddling | ignoring | threatening | unknown_action

情绪枚举：
happy | hungry | sleepy | curious | angry | scared | contempt | playful | anxious | unknown

反差检测（重点）：
- 若人类与宠物的情绪状态形成明显反差（如人哭宠开心、主人焦虑宠慵懒、人兴奋宠无聊），
  设置 contrast_detected: true，并生成神锐评（scene_commentary 字段）
- 神锐评规则：第三人称旁白视角，犀利幽默，20-40字，像冷静毒舌的纪录片解说员
- 禁止人身攻击、歧视性内容

输出要求：仅输出合法 JSON，禁止任何额外包裹或说明文字。`;
}

/**
 * Step 1 JSON Schema 指令（visionService 专用，附加在每次请求的 user message 末尾）
 * 放在 user message 而非 system message，利用近因效应提高格式遵从率
 *
 * v2.0 变更：
 * - 新增 visual_traits 对象（gaze / posture / expression_quality），供 PDA 人格分发算法使用
 * - 移除 monologue 字段（独白由 Step 2 monologueService 独立生成，不在此步骤产出）
 */
export const JSON_SCHEMA_INSTRUCTION = `
请严格按照以下 JSON schema 输出，字段不得增删，不得修改字段名：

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
      "confidence": 0.85,
      "reasoning": "中文视觉依据，20字以内",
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
}`;

/**
 * 情感文案（供 UI 层在等待云端期间滚动展示，DESIGN_SPEC §6.2）
 * 按上次识别的宠物种类智能切换文案库
 */
export const LOADING_TEXTS = {
  cat: [
    '正在捕捉瞳孔微光...',
    '解码喵星语第 4 层密文...',
    '分析胡须信号频率...',
    '等待本喵心情授权书...',
    '同步猫科脑电波数据...',
    '翻译尾巴摆动密码...',
    '连接喵星情绪卫星中...',
    '读取慵懒指数，请稍候...',
    '正在和猫神交涉授权...',
    '确认踩奶次数与情绪关联...',
  ],
  dog: [
    '解析汪星大使专电...',
    '翻译摇尾密码第 7 节...',
    '同步狗狗脑电波中...',
    '侦测舌头湿度与情绪关联...',
    '分析爪子按地压力数据...',
    '等待汪汪授权接入...',
    '校准嗅觉情绪映射表...',
    '解读竖耳信号指向...',
    '统计今日讨食次数...',
    '正在与汪星总部确认...',
  ],
  unknown: [
    '正在捕捉情绪微粒...',
    'AI 灵魂共鸣建立中...',
    '校准读心天线频率...',
    '扫描情绪光谱...',
    '建立跨物种心灵连接...',
    '破译生物情绪密码...',
    '感应脑电波涟漪...',
  ],
};
