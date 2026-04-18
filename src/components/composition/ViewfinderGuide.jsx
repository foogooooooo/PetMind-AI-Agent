/**
 * ViewfinderGuide.jsx — 构图辅助取景框（DESIGN_SPEC §2.1）
 *
 * 4 种状态颜色实时响应本地模型的构图判断：
 * - vf_no_pet：灰白色虚线，快门禁用
 * - vf_too_small：黄色 + glow，快门禁用
 * - vf_partial：黄色 + glow，快门禁用
 * - vf_ready：绿色脉冲 glow，快门激活
 *
 * 四角 L 形标记跟随边框颜色变化。
 * 本地模型降级时（localModelFailed=true）显示白色虚线，快门始终可按。
 */
import React from 'react';
import { COMPOSITION_STATE } from '../../store/appStore.js';

const STATE_CONFIG = {
  [COMPOSITION_STATE.NO_PET]: {
    borderColor: 'var(--color-vf-no-pet)',
    boxShadow: 'none',
    borderStyle: '3px dashed',
    animation: 'none',
  },
  [COMPOSITION_STATE.TOO_SMALL]: {
    borderColor: 'var(--color-vf-warning)',
    boxShadow: 'var(--glow-vf-warning)',
    borderStyle: '3px solid',
    animation: 'none',
  },
  [COMPOSITION_STATE.PARTIAL]: {
    borderColor: 'var(--color-vf-warning)',
    boxShadow: 'var(--glow-vf-warning)',
    borderStyle: '3px solid',
    animation: 'none',
  },
  [COMPOSITION_STATE.READY]: {
    borderColor: 'var(--color-vf-ready)',
    boxShadow: 'var(--glow-vf-ready)',
    borderStyle: '3px solid',
    animation: 'vf-ready-pulse 1.4s ease-in-out infinite',
  },
};

/**
 * @param {object} props
 * @param {string} props.state        - COMPOSITION_STATE 枚举值
 * @param {boolean} props.modelFailed - 本地模型加载失败标记
 */
export default function ViewfinderGuide({ state, modelFailed }) {
  // 降级模式：取景框白色，快门始终可按
  const effectiveState = modelFailed ? 'fallback' : (state || COMPOSITION_STATE.NO_PET);

  const config = STATE_CONFIG[effectiveState] ?? STATE_CONFIG[COMPOSITION_STATE.NO_PET];
  const color = config.borderColor;

  // 取景框尺寸（DESIGN_SPEC §2.1）
  // 宽：屏幕 85%，高：屏幕 58%，垂直居中于 40% 位置
  const vfStyle = {
    position: 'absolute',
    left: '7.5vw',          // (1 - 0.85) / 2 = 7.5%
    width: '85vw',
    height: '58vh',
    top: '40vh',
    transform: 'translateY(-50%)',
    borderRadius: 'var(--radius-lg)',
    border: `${config.borderStyle} ${color}`,
    boxShadow: config.boxShadow,
    transition: 'border-color 350ms ease-in-out, box-shadow 350ms ease-in-out',
    animation: config.animation,
    willChange: 'box-shadow',  // R-07：GPU 合成提示
    pointerEvents: 'none',     // 不拦截点击事件
  };

  return (
    <div style={vfStyle} aria-hidden="true">
      {/* 四角 L 形标记 */}
      <CornerMarks color={color} />
    </div>
  );
}

/**
 * 四角 L 形标记组件（DESIGN_SPEC §2.1：各边长 28px，线宽 3px）
 */
function CornerMarks({ color }) {
  const size = 28;   // 每段 L 形的长度
  const lw = 3;      // 线宽

  const corners = [
    { top: 0,    left: 0,    borderTop: `${lw}px solid`, borderLeft: `${lw}px solid` },
    { top: 0,    right: 0,   borderTop: `${lw}px solid`, borderRight: `${lw}px solid` },
    { bottom: 0, left: 0,    borderBottom: `${lw}px solid`, borderLeft: `${lw}px solid` },
    { bottom: 0, right: 0,   borderBottom: `${lw}px solid`, borderRight: `${lw}px solid` },
  ];

  return (
    <>
      {corners.map((pos, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            width: size, height: size,
            borderColor: color,
            transition: 'border-color 350ms ease-in-out',
            ...pos,
          }}
        />
      ))}
    </>
  );
}
