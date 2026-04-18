/**
 * snapshotService.js — 快照识别服务（单步直出架构）
 *
 * 简单封装 zhipu.ts 的单步直出分析
 */

import { analyzePet } from '../lib/zhipu';
import { FALLBACK_MONOLOGUES } from '../constants/promptConfig.js';

// Step 1 完成时的事件回调（供 RitualScreen Phase 2→3 过渡）
const step1Listeners = [];
export function onStep1Complete(cb) {
  step1Listeners.push(cb);
  return () => {
    const idx = step1Listeners.indexOf(cb);
    if (idx > -1) step1Listeners.splice(idx, 1);
  };
}

/**
 * 执行快照识别（单步直出架构）
 *
 * @param {string} imageBase64            - 纯 base64（不含 data URI 前缀）
 * @param {object|null} localHint         - 本地模型最后检测结果（构图辅助缓存）
 * @param {AbortSignal} [signal]          - AbortController 信号（点击"再拍"时中止）
 * @returns {Promise<SnapshotResult>}
 */
export async function analyzeSnapshot(imageBase64, localHint, signal) {
  try {
    console.log('[snapshotService] 开始单步直出分析...');
    
    // 使用 zhipu.ts 单步直出架构
    const result = await analyzePet(imageBase64);
    
    // 通知 RitualScreen：Phase 2 → Phase 3 过渡
    // 单步直出架构使用简化数据
    step1Listeners.forEach(cb => cb({
      entities: [{
        entity_type: result.subject_tag.includes('猫') ? 'cat' : 
                   result.subject_tag.includes('狗') ? 'dog' : 
                   result.subject_tag.includes('人类') ? 'human' : 'unknown',
        emotion: 'unknown',
        breed_hint: '未知品种',
        visual_traits: {
          gaze: 'neutral',
          posture: 'relaxed',
          expression_quality: 'neutral'
        }
      }],
      is_human_visible: result.subject_tag.includes('人类') || result.subject_tag.includes('两脚兽'),
      head_bbox: [0.25, 0.08, 0.50, 0.40] // 单步直出架构不再有 head_bbox
    }));
    
    // 构建返回结果
    return {
      entities: [{
        entity_type: result.subject_tag.includes('猫') ? 'cat' : 
                   result.subject_tag.includes('狗') ? 'dog' : 
                   result.subject_tag.includes('人类') ? 'human' : 'unknown',
        emotion: 'unknown',
        breed_hint: '未知品种',
        visual_traits: {
          gaze: 'neutral',
          posture: 'relaxed',
          expression_quality: 'neutral'
        }
      }],
      is_human_visible: result.subject_tag.includes('人类') || result.subject_tag.includes('两脚兽'),
      head_bbox: [0.25, 0.08, 0.50, 0.40], // 单步直出架构不再有 head_bbox
      monologue: result.monologue,
      candidates: [result.monologue],
      monologue_source: 'zhipu_v4',
    };
    
  } catch (err) {
    console.warn('[snapshotService] 分析失败，使用兜底文案', err);
    
    // 返回兜底结果
    const fallbackMonologue = FALLBACK_MONOLOGUES[
      Math.floor(Math.random() * FALLBACK_MONOLOGUES.length)
    ];
    
    return {
      entities: [{
        entity_type: 'unknown',
        emotion: 'unknown',
        breed_hint: '未知品种',
        visual_traits: {
          gaze: 'neutral',
          posture: 'relaxed',
          expression_quality: 'neutral'
        }
      }],
      is_human_visible: false,
      head_bbox: [0.25, 0.08, 0.50, 0.40],
      monologue: fallbackMonologue,
      candidates: [fallbackMonologue],
      monologue_source: 'fallback',
    };
  }
}
