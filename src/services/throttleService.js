/**
 * 节流服务（最后防线）
 * 在智能截帧架构下，此服务是云端调用的最后一道成本保障
 * frameSelectionService 已内置了 MIN_CLOUD_CALL_INTERVAL_MS 检查，
 * 此服务作为双重保障，防止任何边缘情况导致过于频繁的 API 调用
 */

const MIN_INTERVAL_MS =
  parseInt(import.meta.env.VITE_RECOGNITION_INTERVAL_MS) || 2000;

let lastCallTime = 0;

/**
 * 检查是否允许立即发起云端调用
 * 在 frameSelectionService.onCloudTrigger 回调内调用（最后防线检查）
 */
export function canCallNow() {
  return Date.now() - lastCallTime >= MIN_INTERVAL_MS;
}

/**
 * 记录一次云端调用发起（在 fetch 请求发出后立即调用）
 */
export function recordCall() {
  lastCallTime = Date.now();
}

/**
 * 获取距下次可调用的剩余毫秒数（供 UI 渲染 CooldownIndicator）
 * @returns {number} 剩余毫秒，0 表示已就绪
 */
export function getTimeUntilReady() {
  const elapsed = Date.now() - lastCallTime;
  return Math.max(0, MIN_INTERVAL_MS - elapsed);
}

/**
 * 重置节流计时器（切换摄像头或进入上传模式后调用）
 */
export function resetThrottle() {
  lastCallTime = 0;
}
