/**
 * useHaptic.js — 触觉反馈 Hook
 *
 * 封装 navigator.vibrate API，iOS Safari 不支持时静默降级。
 * 振动模式参考：DESIGN_SPEC §7.3
 */

/**
 * 触发触觉反馈
 * @param {number | number[]} pattern - 振动模式（毫秒数组或单个数值）
 */
export function haptic(pattern) {
  if ('vibrate' in navigator) {
    navigator.vibrate(pattern);
  }
  // iOS Safari 不支持 vibrate → 静默降级，不报错
}

// 预定义触觉模式（DESIGN_SPEC §7.3）
export const HAPTIC = {
  VF_READY:        [30],              // 构图到位：轻微提示
  SHUTTER:         [50],              // 快门按下：清脆一击
  REVEAL_NORMAL:   [40],              // 普通情绪揭晓：轻拍一下
  REVEAL_ROAST:    [60, 40, 60],      // 神锐评揭晓：双击重击
  ERROR:           [30, 20, 30, 20, 30], // 识别失败：三短振
  SAVE_SUCCESS:    [20, 20, 40],      // 保存成功：渐强上升
  COOLDOWN_CLICK:  [10],              // 冷却中误触：几乎无感
  OFFLINE_CHANGE:  [50, 30, 20],      // 网络离线：下沉渐弱
  NETWORK_RESTORE: [20, 20, 40],      // 网络恢复：渐强上升
};
