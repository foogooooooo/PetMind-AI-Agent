/**
 * motionEnhancer.ts — Framer Motion 动画增强（商业化品质优化）
 * 
 * 功能：提供平滑的页面转场、弹性回弹动画和触感反馈
 */

import { motion, AnimatePresence } from 'framer-motion';

// ─────────────────────────────────────────────────────────────────────────────
// 页面转场动画
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Darkroom 到 ResultView 的平滑缩放淡入效果
 */
export const pageTransitionVariants = {
  initial: {
    opacity: 0,
    scale: 0.95,
    y: 20,
  },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.34, 1.56, 0.64, 1], // 弹性缓动
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -20,
    transition: {
      duration: 0.3,
      ease: "easeInOut",
    },
  },
};

/**
 * 气泡弹出弹性动画
 */
export const bubbleSpringVariants = {
  hidden: {
    opacity: 0,
    scale: 0.5,
    y: 10,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 25,
      mass: 1,
    },
  },
};

/**
 * 按钮点击弹性动画
 */
export const buttonTapVariants = {
  tap: {
    scale: 0.95,
    transition: {
      type: "spring",
      stiffness: 500,
      damping: 25,
    },
  },
  hover: {
    scale: 1.05,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 10,
    },
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 触感反馈（Haptic Feedback）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 触发设备震动（如果支持）
 * @param pattern 震动模式（毫秒数组）
 */
export function triggerHapticFeedback(pattern: number | number[] = 50): void {
  if (typeof window === 'undefined' || !('navigator' in window)) return;
  
  const navigator = window.navigator as any;
  
  // 检查是否支持震动API
  if (navigator.vibrate) {
    try {
      if (Array.isArray(pattern)) {
        navigator.vibrate(pattern);
      } else {
        navigator.vibrate(pattern);
      }
    } catch (err) {
      console.warn('[Haptic] 震动失败:', err);
    }
  }
}

/**
 * 标准按钮点击震动
 */
export function triggerButtonHaptic(): void {
  triggerHapticFeedback([0, 30, 20, 30]);
}

/**
 * 成功反馈震动
 */
export function triggerSuccessHaptic(): void {
  triggerHapticFeedback([0, 50, 30, 50]);
}

/**
 * 错误反馈震动
 */
export function triggerErrorHaptic(): void {
  triggerHapticFeedback([0, 100, 50, 100, 50, 100]);
}

// ─────────────────────────────────────────────────────────────────────────────
// 动画组件
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 弹性动画容器
 */
export const SpringContainer = motion.div;

/**
 * 弹性动画按钮
 */
export const SpringButton = motion.button;

/**
 * 弹性动画图片
 */
export const SpringImage = motion.img;

// ─────────────────────────────────────────────────────────────────────────────
// 预设动画配置
// ─────────────────────────────────────────────────────────────────────────────

export const animationPresets = {
  pageTransition: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
    transition: { duration: 0.4, ease: "easeInOut" },
  },
  
  fadeIn: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: 0.3 },
  },
  
  scaleIn: {
    initial: { opacity: 0, scale: 0.8 },
    animate: { opacity: 1, scale: 1 },
    transition: { type: "spring", stiffness: 300, damping: 20 },
  },
  
  slideUp: {
    initial: { opacity: 0, y: 50 },
    animate: { opacity: 1, y: 0 },
    transition: { type: "spring", stiffness: 300, damping: 25 },
  },
};
