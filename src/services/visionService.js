/**
 * visionService.js — 云端 Vision API 调用服务（v2.0 快照模式更新）
 *
 * v2.0 新增 `analyzeEmotion()`（Step 1 专属，仅情绪分析，不生成独白）：
 *   - detail 参数升级：low → high（获取最高精度）
 *   - System Prompt 更新：移除独白生成，新增 visual_traits 输出
 *   - 返回数据中 monologue 字段恒为 null
 *
 * 保留原 `analyzeImage()`（v1.0 合并调用，保留作历史参考，实际已由 snapshotService 替代）
 *
 * 参考：AI_SPEC.md §6 + §9
 */

import {
  buildSoloPetPrompt,
  buildMultiEntityPrompt,
  buildStep1SoloPetPrompt,
  buildStep1MultiEntityPrompt,
  JSON_SCHEMA_INSTRUCTION,
  STEP1_JSON_SCHEMA_INSTRUCTION,
} from '../constants/visionPrompts.js';

const VISION_API_BASE_URL =
  import.meta.env.VITE_VISION_API_BASE_URL || 'https://api.openai.com/v1';
const VISION_API_KEY = import.meta.env.VITE_VISION_API_KEY;
const VISION_MODEL = import.meta.env.VITE_VISION_MODEL || 'gpt-4o';
const VISION_TIMEOUT_MS =
  parseInt(import.meta.env.VITE_VISION_TIMEOUT_MS) || 5000;
const CONFIDENCE_THRESHOLD =
  parseFloat(import.meta.env.VITE_CONFIDENCE_THRESHOLD) || 0.65;

// 全局唯一的请求控制器（保证最大并发 1 个，新请求到来时自动取消旧请求）
let currentAbortController = null;

/**
 * 核心接口：向 Vision API 发起合并调用
 * 同时完成情绪识别 + 独白生成，单次 API 调用，延迟降低约 40%
 *
 * @param {string} imageBase64 - captureFrame 或 processUploadedFile 的返回值
 * @param {object} [localHint] - 本地检测服务提供的上下文（petType + boundingBox）
 * @param {boolean} [isMultiEntity] - 是否启用多实体分析 System Prompt（P1 功能）
 * @returns {Promise<object>} 解析后的 JSON，符合 PRD §4.2 schema
 * @throws {TimeoutError} 超过 5s 或被主动取消
 * @throws {ApiError} 4xx/5xx 响应
 * @throws {ParseError} JSON 解析失败
 */
export async function analyzeImage(imageBase64, localHint = {}, isMultiEntity = false) {
  if (!VISION_API_KEY) {
    throw new Error('[VisionService] VITE_VISION_API_KEY 未配置，请检查 .env 文件');
  }

  // 取消上一个未完成的请求（PRD 约束：最大并发 1 个）
  if (currentAbortController) {
    currentAbortController.abort();
  }
  currentAbortController = new AbortController();

  const systemPrompt = isMultiEntity
    ? buildMultiEntityPrompt()
    : buildSoloPetPrompt(localHint.petType, localHint.confidence, localHint.boundingBox);

  const requestBody = {
    model: VISION_MODEL,
    max_tokens: 600,
    // 温度 0.75：保证 JSON 格式稳定性的前提下，给独白创作留有足够创意空间
    temperature: 0.75,
    messages: [
      {
        role: 'system',
        content: systemPrompt,
      },
      {
        role: 'user',
        content: [
          buildImageContent(imageBase64),
          {
            type: 'text',
            // Schema 放在 user message 而非 system message，利用近因效应提高格式遵从率
            text: JSON_SCHEMA_INSTRUCTION,
          },
        ],
      },
    ],
  };

  // 在 AbortController 上叠加超时（5s），两种取消路径均会触发 AbortError
  const timeoutId = setTimeout(
    () => currentAbortController?.abort(),
    VISION_TIMEOUT_MS
  );

  try {
    const response = await fetch(`${VISION_API_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${VISION_API_KEY}`,
      },
      body: JSON.stringify(requestBody),
      signal: currentAbortController.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new ApiError(response.status, body);
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content ?? '';
    return parseVisionResponse(rawContent);
  } catch (error) {
    clearTimeout(timeoutId);

    if (error.name === 'AbortError') {
      throw new TimeoutError('Vision API 请求超时或被主动取消');
    }
    throw error;
  } finally {
    currentAbortController = null;
  }
}

/**
 * v2.0 新增：Step 1 情绪分析接口（仅分析，不生成独白）
 *
 * @param {string} imageBase64        - 纯 base64（可含 data URI 前缀，内部自动处理）
 * @param {object|null} localHint     - 本地模型检测结果（构图辅助缓存）
 * @param {boolean} [isMultiEntity]   - 是否使用多实体分析 Prompt
 * @param {AbortSignal} [signal]      - 中止信号（点击"再拍"时传入）
 * @returns {Promise<SnapshotEmotionResult>}
 * @throws {TimeoutError} 超时
 * @throws {ApiError} 4xx/5xx
 * @throws {ParseError} JSON 解析失败
 */
export async function analyzeEmotion(imageBase64, localHint = null, isMultiEntity = false, signal) {
  if (!VISION_API_KEY) {
    throw new Error('[visionService] VITE_VISION_API_KEY 未配置，请检查 .env 文件');
  }

  if (currentAbortController) currentAbortController.abort();
  currentAbortController = new AbortController();

  // 合并外部信号
  signal?.addEventListener('abort', () => currentAbortController?.abort());

  // v2.0 Step 1 System Prompt（仅情绪分析，含 visual_traits schema）
  const systemPrompt = isMultiEntity
    ? (buildStep1MultiEntityPrompt?.() ?? buildMultiEntityPrompt())
    : (buildStep1SoloPetPrompt?.(localHint?.class, localHint?.confidence, localHint?.boundingBox)
        ?? buildSoloPetPrompt(localHint?.class, localHint?.confidence, localHint?.boundingBox));

  const schemaInstruction = STEP1_JSON_SCHEMA_INSTRUCTION ?? JSON_SCHEMA_INSTRUCTION;

  const requestBody = {
    model:       VISION_MODEL,
    max_tokens:  500,
    temperature: 0.30,  // Step 1 需要稳定的 JSON 输出，温度较低
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          buildImageContent(imageBase64, 'high'),  // v2.0：高精度模式
          { type: 'text', text: schemaInstruction },
        ],
      },
    ],
  };

  const timeoutId = setTimeout(
    () => currentAbortController?.abort(),
    VISION_TIMEOUT_MS
  );

  try {
    const response = await fetch(`${VISION_API_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${VISION_API_KEY}`,
      },
      body:   JSON.stringify(requestBody),
      signal: currentAbortController.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      // 5xx 自动重试一次（AI_SPEC §10）
      if (response.status >= 500 && !signal?.aborted) {
        return analyzeEmotion(imageBase64, localHint, isMultiEntity, signal);
      }
      throw new ApiError(response.status, body);
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content ?? '';
    return parseVisionResponse(rawContent);

  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') throw new TimeoutError('Vision API Step1 超时或被取消');
    throw error;
  } finally {
    currentAbortController = null;
  }
}

/**
 * 将 base64 图片构建为 OpenAI Vision API 所需的 content block
 *
 * @param {string} base64
 * @param {'low'|'high'} [detail='high'] - v2.0 快照模式默认 high（AI_SPEC §6.3）
 */
function buildImageContent(base64, detail = 'high') {
  const pureBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
  return {
    type: 'image_url',
    image_url: {
      url: `data:image/jpeg;base64,${pureBase64}`,
      detail,  // v2.0：high（原 low）
    },
  };
}

/**
 * 解析 Vision 模型的原始文本响应
 * 处理常见的格式问题：markdown 代码块包裹、多余空白、注释文字
 * @param {string} rawContent
 * @returns {object} 结构化的 VisionResponse
 */
function parseVisionResponse(rawContent) {
  let jsonString = rawContent.trim();

  // 模型有时会用 ```json ... ``` 包裹输出，需要提取内部内容
  const codeBlockMatch = jsonString.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    jsonString = codeBlockMatch[1].trim();
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new ParseError(
      `Vision 响应 JSON 解析失败。原始内容：${rawContent.slice(0, 200)}`
    );
  }

  // 对置信度低于阈值的宠物实体，强制降级为 unknown 情绪（PRD §4.2 约束）
  if (Array.isArray(parsed.entities)) {
    parsed.entities = parsed.entities.map(entity => {
      if (entity.entity_type !== 'human' && entity.confidence < CONFIDENCE_THRESHOLD) {
        return { ...entity, emotion: 'unknown' };
      }
      return entity;
    });
  }

  return parsed;
}

// ─── 错误类型定义（供调用方 instanceof 判断，精确处理不同错误） ───────────

/** Vision API 返回非 2xx 状态码 */
export class ApiError extends Error {
  constructor(statusCode, body) {
    super(`Vision API 错误 ${statusCode}: ${body.slice(0, 100)}`);
    this.statusCode = statusCode;
    this.body = body;
    this.name = 'ApiError';
  }
}

/** 请求超时（含主动取消） */
export class TimeoutError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TimeoutError';
  }
}

/** 模型返回的内容不是合法 JSON */
export class ParseError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ParseError';
  }
}
