/**
 * 智能截帧选择服务
 * 替代 PRD 原有的"定时器节流"，改为质量驱动的云端触发机制
 *
 * 核心算法：维护一个滚动稳定窗口，当连续 N 帧均满足质量要求时，
 * 选出得分最高的帧触发云端识别。只在"指哪打哪"的最佳时机出手。
 *
 * 与 PRD 的差异：最小间隔从 3000ms 调整为 2000ms（用户批准），
 * 实际因为稳定窗口的存在，有效调用频率约 3-6s 一次，成本控制更优。
 */

// 稳定窗口大小：需要连续 N 帧全部满足条件才触发
const STABILITY_WINDOW_SIZE =
  parseInt(import.meta.env.VITE_FRAME_STABILITY_WINDOW) || 5;

// 触发云端调用的最低质量分（综合置信度 + 面积评分）
const QUALITY_TRIGGER_THRESHOLD =
  parseFloat(import.meta.env.VITE_FRAME_QUALITY_THRESHOLD) || 0.68;

// 云端调用最小间隔（硬限，防止费用失控）
const MIN_CLOUD_CALL_INTERVAL_MS =
  parseInt(import.meta.env.VITE_RECOGNITION_INTERVAL_MS) || 2000;

// 宠物占画面面积的最小比例（太小则无法准确识别情绪）
const MIN_PET_AREA_RATIO =
  parseFloat(import.meta.env.VITE_MIN_PET_AREA_RATIO) || 0.08;

// 相邻帧 bounding box 中心点最大允许漂移（归一化坐标，超出则认为宠物在移动）
const MAX_CENTER_DRIFT = 0.12;

let recentFrames = [];
let lastCloudCallTime = 0;
let triggerCallback = null;

/**
 * 计算两个 bounding box 中心点之间的欧氏距离（归一化坐标）
 */
function centerDrift(box1, box2) {
  const cx1 = box1.x + box1.width / 2;
  const cy1 = box1.y + box1.height / 2;
  const cx2 = box2.x + box2.width / 2;
  const cy2 = box2.y + box2.height / 2;
  return Math.sqrt((cx1 - cx2) ** 2 + (cy1 - cy2) ** 2);
}

/**
 * 计算单帧的综合质量分（0-1）
 * 权重设计：置信度占 55%（AI 判断最重要），面积占 45%（宠物要足够近）
 */
function computeFrameScore(frame) {
  const { confidence, boundingBox } = frame;
  const area = boundingBox.width * boundingBox.height;
  // 宠物占画面 25% 时面积分满分，线性缩放
  const sizeScore = Math.min(area / 0.25, 1.0);
  return confidence * 0.55 + sizeScore * 0.45;
}

/**
 * 判断最近 N 帧的 bounding box 是否足够稳定（宠物未大幅移动）
 */
function isStable(frames) {
  if (frames.length < 2) return false;
  for (let i = 1; i < frames.length; i++) {
    const drift = centerDrift(frames[i - 1].boundingBox, frames[i].boundingBox);
    if (drift > MAX_CENTER_DRIFT) return false;
  }
  return true;
}

/**
 * 喂入一帧本地检测结果，由服务评估是否触发云端调用
 * 此函数由 localDetectionService 的 onPetDetected 回调调用
 * @param {object} detectionResult - localDetectionService 的推理结果
 */
export function feedFrame(detectionResult) {
  recentFrames.push(detectionResult);

  // 只保留最近 STABILITY_WINDOW_SIZE 帧，避免内存无限增长
  if (recentFrames.length > STABILITY_WINDOW_SIZE) {
    recentFrames.shift();
  }

  // 条件①：需要足够数量的帧来判断稳定性
  if (recentFrames.length < STABILITY_WINDOW_SIZE) return;

  // 条件②：距离上次云端调用已满最小间隔（最后防线，防费用失控）
  const now = Date.now();
  if (now - lastCloudCallTime < MIN_CLOUD_CALL_INTERVAL_MS) return;

  // 条件③：所有帧中宠物面积都满足最小要求（宠物不能太远）
  const allLargeEnough = recentFrames.every(
    f => f.boundingBox.width * f.boundingBox.height >= MIN_PET_AREA_RATIO
  );
  if (!allLargeEnough) return;

  // 条件④：bounding box 位置稳定（宠物相对静止，减少运动模糊）
  if (!isStable(recentFrames)) return;

  // 条件⑤：综合质量分达到阈值（置信度高 + 宠物在画面中足够大）
  const avgScore =
    recentFrames.reduce((sum, f) => sum + computeFrameScore(f), 0) /
    recentFrames.length;
  if (avgScore < QUALITY_TRIGGER_THRESHOLD) return;

  // 所有条件满足！选出质量分最高的帧元数据，触发云端调用
  const bestFrame = recentFrames.reduce((best, f) =>
    computeFrameScore(f) > computeFrameScore(best) ? f : best
  );

  // 立即更新时间戳并清空窗口，防止在当前批次内重复触发
  lastCloudCallTime = now;
  recentFrames = [];

  triggerCallback?.(bestFrame);
}

/**
 * 宠物消失时重置稳定窗口（由 localDetectionService.onNoPet 回调调用）
 */
export function resetWindow() {
  recentFrames = [];
}

/**
 * 注册云端触发回调
 * 回调接收 bestFrame（LocalDetectionResult），但不含图像数据
 * 调用方应在收到回调后立即调用 cameraService.captureFrame 截取当前帧
 * @param {Function} callback
 */
export function onCloudTrigger(callback) {
  triggerCallback = callback;
}

/**
 * 手动重置冷却计时（切换摄像头后调用，让下次检测可以立即触发）
 */
export function resetCooldown() {
  lastCloudCallTime = 0;
  recentFrames = [];
}

/**
 * 获取距下次可触发的剩余毫秒数（用于 UI 显示冷却状态）
 * @returns {number} 剩余毫秒，0 表示已可触发
 */
export function getTimeUntilReady() {
  const elapsed = Date.now() - lastCloudCallTime;
  return Math.max(0, MIN_CLOUD_CALL_INTERVAL_MS - elapsed);
}
