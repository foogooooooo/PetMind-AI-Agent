/**
 * monologueService.js — 独白生成服务（Step 2，v2.0 新增）
 *
 * 替代并升级 v1.0 的 llmFallbackService，从降级路径升级为主路径。
 * 每次快照都会调用（非仅在 Vision 失败时）。
 *
 * 职责：
 * - 接收 Step 1 情绪分析结果 + PDA 人格包
 * - 调用轻量 LLM（gpt-4o-mini）生成 3 条候选独白
 * - 超时/失败时从 OFFLINE_FALLBACK 静态库选取
 *
 * 参考：AI_SPEC.md §7 + COPY_SPEC.md §2.2
 */

import { PERSONA_SYSTEM_PROMPTS, VIEWPORT_ADDENDA, MONOLOGUE_CONSTRAINTS, FEW_SHOT_EXAMPLES, OFFLINE_FALLBACK, VIEWPORT_VIOLATION_HINTS } from '../constants/promptConfig.js';

const LLM_TIMEOUT_MS = parseInt(import.meta.env.VITE_LLM_TIMEOUT_MS) || 3000;
const LLM_API_BASE   = import.meta.env.VITE_VISION_API_BASE_URL || 'https://api.openai.com/v1';
const LLM_MODEL      = import.meta.env.VITE_LLM_MODEL || 'gpt-4o-mini';
// Step 2 可复用 Vision API Key，若有独立配置则优先使用
const LLM_API_KEY    = import.meta.env.VITE_LLM_API_KEY || import.meta.env.VITE_VISION_API_KEY || '';

/**
 * Step 2：根据情绪分析结果生成独白候选
 *
 * @param {object} emotionResult    - visionService Step 1 返回值
 * @param {object|null} personalityPacket - PDA 人格包（含 llm_directive）
 * @param {'solo_pet'|'human_visible'} viewportMode - 视界模式
 * @param {number} [count=3]        - 候选数量
 * @param {AbortSignal} [signal]    - 中止信号
 * @returns {Promise<{ candidates: string[], source: 'llm'|'offline_fallback' }>}
 */
export async function generateCandidates(emotionResult, personalityPacket, viewportMode, count = 3, signal) {
  const firstPet = emotionResult.entities?.find(e => e.entity_type !== 'human');
  const petType  = firstPet?.entity_type ?? 'cat';
  const emotion  = firstPet?.emotion ?? 'unknown';
  const voicePreset = personalityPacket?.voice_preset ?? (petType === 'cat' ? 'wandering_sage' : 'energetic_citizen');

  if (!LLM_API_KEY) {
    console.warn('[monologueService] 未配置 LLM API Key，使用离线兜底');
    return getOfflineFallback(petType, emotion);
  }

  try {
    // 构建 System Prompt（电击咒语 + 视界规则 + PDA 指令）
    const systemContent = buildSystemPrompt(voicePreset, viewportMode, personalityPacket);
    const userContent   = buildUserMessage(firstPet, voicePreset, viewportMode, count);

    const controller = new AbortController();
    // 合并外部信号（组件卸载 abort）和超时信号
    const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    let externalAborted = false;
    signal?.addEventListener('abort', () => {
      externalAborted = true;
      controller.abort();
    });

    try {
      const response = await fetch(`${LLM_API_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model: LLM_MODEL,
          messages: [
            { role: 'system', content: systemContent },
            { role: 'user',   content: userContent },
          ],
          temperature: MONOLOGUE_CONSTRAINTS?.temperature ?? 0.92,
          max_tokens:  200,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      const raw  = data.choices?.[0]?.message?.content?.trim() ?? '[]';

      // 解析 JSON 数组
      const candidates = parseMonologueCandidates(raw, count, petType, emotion);

      // 视界违规后处理（COPY_SPEC §4.3）
      const safe = candidates.map(m => {
        const isViolation = VIEWPORT_VIOLATION_HINTS?.some(hint => m.includes(hint));
        return isViolation ? getRandomOffline(petType, emotion) : m;
      });

      // 不再截断！Prompt 已在源头限制字数
      return { candidates: safe, source: 'llm' };

    } finally {
      clearTimeout(timeoutId);
    }

  } catch (err) {
    if (err.name === 'AbortError') throw err;  // 向上传播中止信号
    console.warn('[monologueService] LLM 调用失败，降级到 OFFLINE_FALLBACK', err);
    return getOfflineFallback(petType, emotion);
  }
}

/** 构建 System Prompt（电击咒语 + 视界规则 + PDA 指令）*/
function buildSystemPrompt(voicePreset, viewportMode, personalityPacket) {
  const personaPrompt = PERSONA_SYSTEM_PROMPTS?.[voicePreset]?.system_prompt ?? '';
  const viewportAddendum = VIEWPORT_ADDENDA?.[viewportMode] ?? '';
  const pdaDirective = personalityPacket?.llm_directive ?? '';

  // PDA 指令优先级最高（覆盖通用规则），追加在最前
  return [pdaDirective, personaPrompt, viewportAddendum].filter(Boolean).join('\n\n');
}

/** 构建 User Message（情绪 + Few-shot 示例）*/
function buildUserMessage(entity, voicePreset, viewportMode, count) {
  if (!entity) return `请生成 ${count} 条独白候选。仅输出 JSON 数组。`;

  const emotion   = entity.emotion ?? 'unknown';
  const petType   = entity.entity_type ?? 'cat';
  const breedHint = entity.breed_hint ?? '未知品种';
  const traits    = entity.visual_traits ?? {};

  const examples = FEW_SHOT_EXAMPLES?.[viewportMode]?.[petType]?.[emotion] ?? [];

  return `当前情绪：${emotion}
品种：${breedHint}
视觉气质：眼神=${traits.gaze ?? 'neutral'}，体态=${traits.posture ?? 'relaxed'}，气质=${traits.expression_quality ?? 'neutral'}

参考示例（仿照语气，禁止直接复制）：
${examples.map((e, i) => `${i + 1}. "${e}"`).join('\n')}

请生成 ${count} 条风格各异的独白候选。
仅输出 JSON 数组：["毒舌版", "破防版", "搞笑版"]`.trim();
}

/** 解析 LLM 返回的 JSON 数组，失败时降级 */
function parseMonologueCandidates(raw, count, petType, emotion) {
  try {
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('未找到 JSON 数组');
    const arr = JSON.parse(match[0]);
    if (!Array.isArray(arr) || arr.length === 0) throw new Error('空数组');
    return arr.slice(0, count).map(String);
  } catch {
    // JSON 解析失败，返回兜底
    return getOfflineFallback(petType, emotion).candidates;
  }
}

/** 获取离线兜底独白 */
function getOfflineFallback(petType, emotion) {
  const pool = OFFLINE_FALLBACK?.[petType]?.[emotion]
    ?? OFFLINE_FALLBACK?.[petType]?.unknown
    ?? ['……'];
  // 随机选 3 条（或全部）
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return { candidates: shuffled.slice(0, 3), source: 'offline_fallback' };
}

/** 随机获取一条离线独白（用于违规替换）*/
function getRandomOffline(petType, emotion) {
  const pool = OFFLINE_FALLBACK?.[petType]?.[emotion]
    ?? OFFLINE_FALLBACK?.[petType]?.unknown
    ?? ['……'];
  return pool[Math.floor(Math.random() * pool.length)];
}
