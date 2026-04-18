/**
 * compositionService.js — 构图辅助状态计算服务（v2.0 新增）
 *
 * 职责：将本地模型的检测结果转换为构图辅助状态（vf_no_pet/too_small/partial/ready），
 *       供 UI 层更新取景框颜色和快门按钮状态。
 *
 * 设计原则：
 * - 纯函数 + 轻量状态缓存，无副作用
 * - 替代 v1.0 的 frameSelectionService（原职责：触发云端），
 *   v2.0 职责简化为：计算构图状态
 *
 * 参考：AI_SPEC.md §3
 */

/** 本地模型最后一次成功检测结果（缓存，供仪式 Phase 2 聚焦标注使用）*/
let _lastDetection = null;

/**
 * 将本地检测结果转换为构图辅助状态
 *
 * @param {object|null} result       - 本地模型输出（null 表示无宠物）
 *   @param {number} result.confidence  - 检测置信度 0~1
 *   @param {object} result.boundingBox - 归一化坐标 { x, y, width, height }（0~1）
 *   @param {string} result.class       - 检测类别 'cat' | 'dog'
 * @param {{ x, y, width, height }} viewfinderNorm - 取景框归一化范围（0~1）
 * @returns {'vf_no_pet' | 'vf_too_small' | 'vf_partial' | 'vf_ready'}
 */
export function calcCompositionState(result, viewfinderNorm) {
  const minConfidence = parseFloat(import.meta.env.VITE_LOCAL_CONFIDENCE_THRESHOLD) || 0.50;
  const minAreaRatio  = parseFloat(import.meta.env.VITE_MIN_PET_AREA_RATIO) || 0.08;

  // 无检测结果或置信度不足：无宠物状态
  if (!result || result.confidence < minConfidence) return 'vf_no_pet';

  // 缓存有效检测结果（供仪式使用）
  _lastDetection = result;

  const bb  = result.boundingBox; // 归一化坐标，0~1
  const vf  = viewfinderNorm;

  // 宠物面积过小（< 8% 画面面积）
  const area = bb.width * bb.height;
  if (area < minAreaRatio) return 'vf_too_small';

  // 宠物头部（bbox 顶边）或身体超出取景框边界
  // 只要任一边界超出，提示用户重新构图
  const outsideFrame =
    bb.x < vf.x ||
    bb.y < vf.y ||
    (bb.x + bb.width)  > (vf.x + vf.width) ||
    (bb.y + bb.height) > (vf.y + vf.height);

  if (outsideFrame) return 'vf_partial';

  // 所有条件满足：构图就绪，快门激活
  return 'vf_ready';
}

/**
 * 获取上次有效的本地检测结果（供仪式 Phase 2 聚焦标注使用）
 * 在 localDetectionService 停止推理后依然保留缓存
 *
 * @returns {object|null}
 */
export function getLastDetection() {
  return _lastDetection;
}

/**
 * 清空检测缓存（"再拍一张"时调用）
 */
export function clearLastDetection() {
  _lastDetection = null;
}
