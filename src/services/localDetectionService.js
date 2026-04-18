/**
 * 本地宠物检测服务
 * 使用 TensorFlow.js COCO-SSD 在设备端实时检测猫狗
 * 无需网络，推理延迟 < 100ms，为 UI 提供即时的思维泡泡触发信号
 *
 * 架构说明：在主线程以 100ms 间隔运行推理（setInterval），
 * 不使用 Web Worker，以确保 iOS Safari 15 兼容性（该版本不支持 OffscreenCanvas）
 */

import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

// COCO-SSD 80 类中的宠物类别
const PET_CLASSES = new Set(['cat', 'dog']);

// 从 env 读取参数，允许运营调整而无需改代码
const LOCAL_CONFIDENCE_THRESHOLD =
  parseFloat(import.meta.env.VITE_LOCAL_CONFIDENCE_THRESHOLD) || 0.50;
const INFERENCE_INTERVAL_MS =
  parseInt(import.meta.env.VITE_LOCAL_INFERENCE_INTERVAL_MS) || 100;

let model = null;
let isLoading = false;
let inferenceTimer = null;

// 事件监听器注册表（简单 pub-sub，避免引入额外依赖）
const listeners = {
  onPetDetected: null,   // 检测到宠物 → 立即触发思维泡泡
  onNoPet: null,         // 宠物消失 → 清除气泡
  onModelReady: null,    // 模型加载完成 → 隐藏"AI 就绪中..."
  onModelError: null,    // 模型加载失败 → 降级为定时器模式
};

/**
 * 初始化 TF.js 后端和 COCO-SSD 模型
 * 首次加载约 5.2MB，TF.js 会自动将模型权重缓存到 IndexedDB
 * 二次加载（命中缓存）约 200-500ms
 */
export async function initLocalModel() {
  if (model || isLoading) return;
  isLoading = true;

  try {
    // 优先 WebGL（GPU 加速，30-60ms/次），降级 WASM（80-150ms/次），最终降级 CPU
    try {
      await tf.setBackend('webgl');
      await tf.ready();
    } catch {
      console.warn('[LocalDetection] WebGL 不可用，降级至 WASM 后端');
      try {
        await tf.setBackend('wasm');
        await tf.ready();
      } catch {
        await tf.setBackend('cpu');
        await tf.ready();
      }
    }

    // lite_mobilenet_v2 是移动端最优选择（约 5.2MB，比 mobilenet_v2 的 13MB 轻量得多）
    model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
    listeners.onModelReady?.();
  } catch (error) {
    console.error('[LocalDetection] 模型加载失败，将降级为定时器模式:', error);
    listeners.onModelError?.(error);
  } finally {
    isLoading = false;
  }
}

/**
 * 对单帧进行推理，返回置信度最高的宠物检测结果
 * @param {HTMLVideoElement} videoEl
 * @returns {object|null} 检测结果或 null
 */
async function inferFrame(videoEl) {
  // 视频未就绪时跳过（避免在摄像头切换过渡期间推理）
  if (!model || videoEl.readyState < 2 || videoEl.videoWidth === 0) return null;

  // COCO-SSD 原生支持 HTMLVideoElement，tf.tidy 自动管理张量内存
  const predictions = await model.detect(videoEl);

  // 筛选猫狗，按置信度降序排列
  const petPredictions = predictions
    .filter(p => PET_CLASSES.has(p.class) && p.score >= LOCAL_CONFIDENCE_THRESHOLD)
    .sort((a, b) => b.score - a.score);

  if (petPredictions.length === 0) return null;

  const best = petPredictions[0];
  const [x, y, w, h] = best.bbox;
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;

  // 将像素坐标归一化为 0~1（与 Vision API JSON schema 保持一致）
  return {
    petType: best.class,
    confidence: best.score,
    boundingBox: {
      x: x / vw,
      y: y / vh,
      width: w / vw,
      height: h / vh,
    },
    // 记录所有检测到的宠物种类（供多实体场景判断）
    allPets: petPredictions.map(p => p.class),
  };
}

/**
 * 启动对摄像头视频流的持续推理循环
 * 以 INFERENCE_INTERVAL_MS（默认 100ms）为间隔运行，不阻塞 video 30fps 渲染
 * @param {HTMLVideoElement} videoEl
 */
export function startInferenceLoop(videoEl) {
  if (inferenceTimer) stopInferenceLoop();

  let lastPetSeen = false;

  inferenceTimer = setInterval(async () => {
    try {
      const result = await inferFrame(videoEl);

      if (result) {
        // 检测到宠物 → 立即通知 UI（思维泡泡、聚焦环、情感文案即时触发）
        listeners.onPetDetected?.(result);
        lastPetSeen = true;
      } else if (lastPetSeen) {
        // 宠物从画面消失 → 通知 UI 清除气泡，显示 NoPetState
        listeners.onNoPet?.();
        lastPetSeen = false;
      }
    } catch (error) {
      // 单次推理失败不中断循环（可能是摄像头切换导致的临时异常）
      console.warn('[LocalDetection] 单次推理异常（已忽略）:', error.message);
    }
  }, INFERENCE_INTERVAL_MS);
}

/**
 * 停止推理循环（切换摄像头、页面卸载时调用）
 */
export function stopInferenceLoop() {
  if (inferenceTimer) {
    clearInterval(inferenceTimer);
    inferenceTimer = null;
  }
}

/**
 * 注册事件监听器
 * @param {'onPetDetected'|'onNoPet'|'onModelReady'|'onModelError'} event
 * @param {Function} callback
 */
export function on(event, callback) {
  if (event in listeners) {
    listeners[event] = callback;
  } else {
    console.warn(`[LocalDetection] 未知事件: ${event}`);
  }
}

/**
 * 检查模型是否已加载完成（用于 UI 状态判断）
 */
export function isModelReady() {
  return model !== null;
}

/**
 * 释放模型资源（App 退出时调用，防止 WebGL 上下文泄漏）
 */
export function disposeModel() {
  stopInferenceLoop();
  // COCO-SSD 的 dispose 方法会清理所有 TF 张量
  model?.dispose?.();
  model = null;
}
