/**
 * Bounding Box 坐标转换工具
 * 处理归一化坐标（0~1）与屏幕像素坐标之间的转换
 * 供 UI 层定位独白气泡、思维泡泡、聚焦环等元素
 */

/**
 * 将归一化 bounding box 坐标转换为屏幕像素坐标
 * @param {object} normalizedBox - { x, y, width, height }，值域 0~1
 * @param {number} screenWidth - 摄像头预览区域的渲染宽度（px）
 * @param {number} screenHeight - 摄像头预览区域的渲染高度（px）
 * @returns {{ x, y, width, height, centerX, centerY, headTopY }}
 */
export function toPixelCoords(normalizedBox, screenWidth, screenHeight) {
  const x = normalizedBox.x * screenWidth;
  const y = normalizedBox.y * screenHeight;
  const width = normalizedBox.width * screenWidth;
  const height = normalizedBox.height * screenHeight;

  return {
    x,
    y,
    width,
    height,
    centerX: x + width / 2,
    centerY: y + height / 2,
    // DESIGN_SPEC §6.1 Layer 3 聚焦环的位置：bbox 垂直中心偏上 20%（眼睛区域）
    focusRingY: y + height * 0.30,
  };
}

/**
 * 计算独白气泡的最佳锚点位置
 * 气泡紧贴宠物头部上方，根据宠物在画面的左右位置决定气泡展开方向
 *
 * @param {object} pixelBox - toPixelCoords 的返回值
 * @param {number} bubbleWidth - 气泡当前渲染宽度（px，用于边界检测）
 * @param {number} screenWidth - 屏幕宽度
 * @param {number} [offsetY=16] - 气泡底边距宠物头顶的间距（px）
 * @returns {{ x: number, y: number, tailDirection: 'bottom-left'|'bottom-right' }}
 */
export function calcBubbleAnchor(pixelBox, bubbleWidth, screenWidth, offsetY = 16) {
  const EDGE_MARGIN = 16; // 气泡距屏幕左右边缘的最小间距

  // 宠物在左半屏 → 气泡向右展开（尾巴在左下角）
  // 宠物在右半屏 → 气泡向左展开（尾巴在右下角）
  const isLeftSide = pixelBox.centerX < screenWidth / 2;

  let bubbleX;
  let tailDirection;

  if (isLeftSide) {
    // 气泡左边缘对齐宠物 bbox 左边缘，并确保不超出左侧边缘
    bubbleX = Math.max(EDGE_MARGIN, pixelBox.x);
    // 同时确保气泡不会超出右侧屏幕边缘
    if (bubbleX + bubbleWidth > screenWidth - EDGE_MARGIN) {
      bubbleX = screenWidth - bubbleWidth - EDGE_MARGIN;
    }
    tailDirection = 'bottom-left';
  } else {
    // 气泡右边缘对齐宠物 bbox 右边缘，并确保不超出右侧边缘
    bubbleX = Math.min(
      screenWidth - bubbleWidth - EDGE_MARGIN,
      pixelBox.x + pixelBox.width - bubbleWidth
    );
    // 同时确保不超出左侧屏幕边缘
    if (bubbleX < EDGE_MARGIN) {
      bubbleX = EDGE_MARGIN;
      // 此时气泡中心与宠物不对齐，强制切换尾巴方向
      tailDirection = 'bottom-left';
    } else {
      tailDirection = 'bottom-right';
    }
  }

  // 气泡 y 坐标：宠物头顶上方 offsetY 处（减去气泡自身高度由 CSS 处理）
  const bubbleY = pixelBox.y - offsetY;

  return { x: bubbleX, y: bubbleY, tailDirection };
}

/**
 * 计算两个气泡 DOMRect 之间的垂直重叠量
 * 用于多实体场景的碰撞检测（DESIGN_SPEC §3.1）
 * @param {DOMRect} rect1
 * @param {DOMRect} rect2
 * @returns {number} 重叠高度（px），0 表示不重叠
 */
export function getVerticalOverlap(rect1, rect2) {
  const overlapTop = Math.max(rect1.top, rect2.top);
  const overlapBottom = Math.min(rect1.bottom, rect2.bottom);
  return Math.max(0, overlapBottom - overlapTop);
}

/**
 * 计算思维泡泡三个小圆的位置（DESIGN_SPEC §6.3 Phase 1）
 * @param {object} pixelBox - toPixelCoords 的返回值
 * @returns {Array<{x, y, size, delay}>} 三个小圆的位置和动画参数
 */
export function calcThoughtBubblePositions(pixelBox) {
  const headTopX = pixelBox.centerX;
  const headTopY = pixelBox.y;

  return [
    { x: headTopX,     y: headTopY - 8,  size: 6,  delay: 0 },
    { x: headTopX + 4, y: headTopY - 22, size: 10, delay: 120 },
    { x: headTopX + 8, y: headTopY - 42, size: 16, delay: 250 },
  ];
}
