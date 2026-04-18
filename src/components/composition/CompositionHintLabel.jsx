/**
 * CompositionHintLabel.jsx — 构图提示文案标签（DESIGN_SPEC §2.1）
 *
 * 位于取景框正下方 12px，根据构图状态显示不同引导文案。
 * vf_ready 时文字变绿（rgba(0,230,180,0.95)），其他状态白色。
 * 文案 crossfade 200ms 切换。
 */
import React, { useState, useEffect } from 'react';
import useAppStore, { COMPOSITION_STATE } from '../../store/appStore.js';
import { UI_COPY } from '../../constants/uiCopy.js';

const STATE_HINTS = {
  [COMPOSITION_STATE.NO_PET]:    UI_COPY?.VIEWFINDER?.NO_PET    ?? '把宠物对准框框~',
  [COMPOSITION_STATE.TOO_SMALL]: UI_COPY?.VIEWFINDER?.TOO_SMALL ?? '再靠近一点点 ↗',
  [COMPOSITION_STATE.PARTIAL]:   UI_COPY?.VIEWFINDER?.PARTIAL   ?? '让 TA 的头完整入镜',
  [COMPOSITION_STATE.READY]:     UI_COPY?.VIEWFINDER?.READY     ?? '✓ 完美！按下快门',
  fallback: '调整好角度后按下快门',
};

/**
 * @param {object} props
 * @param {boolean} props.modelFailed - 本地模型失败时显示固定文案
 */
export default function CompositionHintLabel({ modelFailed }) {
  const state = useAppStore(s => s.compositionState);
  const [displayState, setDisplayState] = useState(state);
  const [opacity, setOpacity] = useState(1);

  // crossfade 200ms 切换文案（R-05：仅改 opacity）
  useEffect(() => {
    setOpacity(0);
    const t = setTimeout(() => {
      setDisplayState(modelFailed ? 'fallback' : state);
      setOpacity(1);
    }, 100);
    return () => clearTimeout(t);
  }, [state, modelFailed]);

  const isReady = displayState === COMPOSITION_STATE.READY;
  const text = STATE_HINTS[displayState] ?? STATE_HINTS[COMPOSITION_STATE.NO_PET];

  return (
    <div
      aria-live="polite"
      aria-label={`构图提示：${text}`}
      style={{
        // 位于取景框下方 12px（通过父容器 CSS 定位）
        display: 'inline-block',
        background: 'rgba(10,10,26,0.60)',
        borderRadius: 'var(--radius-pill)',
        padding: '6px 14px',
        opacity,
        transition: 'opacity 100ms ease',
      }}
    >
      <span
        className="text-caption"
        style={{
          color: isReady ? 'rgba(0,230,180,0.95)' : '#FFFFFF',
          transition: 'color 200ms ease',
        }}
      >
        {text}
      </span>
    </div>
  );
}
