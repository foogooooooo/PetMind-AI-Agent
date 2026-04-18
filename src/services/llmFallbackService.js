/**
 * LLM 独白降级服务（PRD §4.4）
 * 触发条件：Vision 合并调用的 monologue 字段为空或 null
 * 策略：使用轻量 LLM（默认 gpt-4o-mini）仅做文字生成，跳过视觉分析
 * 超时：2s（比主路径的 5s 更短，降级就要快）
 * 再次失败：返回 null，由调用方使用本地 OFFLINE_FALLBACK 静态库
 */

const LLM_API_BASE_URL =
  import.meta.env.VITE_VISION_API_BASE_URL || 'https://api.openai.com/v1';
// 降级路径优先用独立的 LLM Key，若未配置则复用 Vision API Key（通常同一账号）
const LLM_API_KEY =
  import.meta.env.VITE_LLM_API_KEY || import.meta.env.VITE_VISION_API_KEY;
const LLM_MODEL = import.meta.env.VITE_LLM_MODEL || 'gpt-4o-mini';
const LLM_TIMEOUT_MS = 2000;

/**
 * 基于情绪标签和宠物种类生成独白（纯文字 LLM，无图像输入）
 * @param {object} params
 * @param {string} params.emotion - 情绪标签（Vision API 已识别）
 * @param {'cat'|'dog'} params.petType - 宠物种类
 * @param {string} [params.breedHint] - 品种提示（可选，增加个性化）
 * @returns {Promise<string|null>} 独白字符串（15-30字），失败返回 null
 */
export async function generateMonologueFallback({ emotion, petType, breedHint = 'unknown' }) {
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), LLM_TIMEOUT_MS);

  const petLabel = petType === 'cat' ? '猫' : '狗';
  // 根据宠物种类选择人格 Prompt（与 Copywriter 的 promptConfig 保持风格一致）
  const personality =
    petType === 'cat'
      ? '高冷傲娇毒舌，内心戏丰富，偶尔阴阳怪气'
      : '热情憨厚戏精，情绪外放，容易过度激动';

  const breedContext =
    breedHint && breedHint !== 'unknown' ? `，品种是${breedHint}` : '';

  try {
    const response = await fetch(`${LLM_API_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        max_tokens: 60,
        temperature: 0.9, // 稍高于主路径，确保降级时也有足够多样性
        messages: [
          {
            role: 'system',
            content: `你是一只${petLabel}，性格：${personality}。用第一人称说一句内心独白，15到30个中文字符，不超过30字。直接输出独白文字，不要引号、不要解释、不要标点之外的符号。不得输出任何攻击性或不当内容。`,
          },
          {
            role: 'user',
            content: `我现在的情绪是：${emotion}${breedContext}。说出此刻最真实的内心独白。`,
          },
        ],
      }),
      signal: abortController.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`LLM fallback HTTP 错误: ${response.status}`);
    }

    const data = await response.json();
    const monologue = data.choices?.[0]?.message?.content?.trim() ?? '';

    // 不再截断！Prompt 已在源头限制字数
    return monologue || null;
  } catch (error) {
    clearTimeout(timeoutId);
    // 降级调用失败时静默处理，返回 null 让调用方使用静态库
    console.warn('[LLMFallback] 降级调用失败，将使用本地静态独白库:', error.message);
    return null;
  }
}
