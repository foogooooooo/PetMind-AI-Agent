/**
 * ShutterButton.jsx — 快门按钮（DESIGN_SPEC §2.1）
 *
 * 4 种状态：
 * - disabled：外圈白色圆环（opacity 0.35），内核灰色（opacity 0.35）
 * - active：外圈白色（opacity 0.90），内核白色，脉冲动画
 * - pressed：内核缩至 52px（80ms），触发全屏白色闪光，进入仪式
 * - cooldown：灰色倒计时数字
 *
 * 交互关键点：
 * - touchstart → unlockAudio()（iOS AudioContext 解锁）
 * - touchend/click → playSound('shutter') + captureFrame() + 切换到仪式
 *
 * 参考：DESIGN_SPEC §2.1 + R-09 + R-10
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import useAppStore, { COMPOSITION_STATE, SCREEN } from '../../store/appStore.js';
import { unlockAudio, playSound } from '../../services/audioService.js';
import { haptic, HAPTIC } from '../../hooks/useHaptic.js';
import { captureFrame } from '../../services/cameraService.js';

const OUTER_SIZE = 80;  // 外圈直径
const INNER_SIZE = 60;  // 内核直径（active）
const INNER_PRESSED = 52; // 按下瞬间内核缩小

/**
 * @param {object} props
 * @param {React.RefObject<HTMLVideoElement>} props.videoRef  - 供截帧
 * @param {React.RefObject<HTMLDivElement>}   props.flashRef  - 全屏闪光 div 的 ref
 * @param {boolean} props.cooldown  - 冷却期标记（由父组件控制）
 */
export default function ShutterButton({ videoRef, flashRef, cooldown }) {
  const compositionState = useAppStore(s => s.compositionState);
  const localModelFailed = useAppStore(s => s.localModelFailed);
  const setScreen        = useAppStore(s => s.setScreen);
  const setCapturedFrame = useAppStore(s => s.setCapturedFrame);
  const showToast        = useAppStore(s => s.showToast);

  const [pressed, setPressed] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const cooldownRef = useRef(null);

  // 判断快门是否可激活
  // 降级模式下（localModelFailed）始终可按；正常模式下需 vf_ready
  const isActive = !cooldown && (
    localModelFailed || compositionState === COMPOSITION_STATE.READY
  );

  // 冷却倒计时（仪式完成后 3s）
  useEffect(() => {
    if (!cooldown) { setCooldownSec(0); return; }

    const cooldownMs = parseInt(import.meta.env.VITE_SNAPSHOT_COOLDOWN_MS) || 3000;
    let remaining = cooldownMs / 1000;
    setCooldownSec(remaining);

    cooldownRef.current = setInterval(() => {
      remaining -= 1;
      setCooldownSec(Math.max(0, remaining));
      if (remaining <= 0) clearInterval(cooldownRef.current);
    }, 1000);

    return () => clearInterval(cooldownRef.current);
  }, [cooldown]);

  // iOS 音频解锁（必须在 touchstart 中调用）
  const handleTouchStart = useCallback(() => {
    unlockAudio();
  }, []);

  // 快门触发逻辑（DESIGN_SPEC §2.6 Phase 0 时序）
  const handleShutter = useCallback(async () => {
    if (!isActive || pressed) return;
    if (cooldown) { haptic(HAPTIC.COOLDOWN_CLICK); return; }

    setPressed(true);

    // 1. 触觉 + 快门音效（0ms）
    haptic(HAPTIC.SHUTTER);
    playSound('shutter');

    // 2. 触发全屏白色闪光动画
    const flashEl = flashRef?.current;
    if (flashEl) {
      flashEl.style.animation = 'shutter-flash 300ms ease-out forwards';
      flashEl.style.display = 'block';
    }

    // 3. 在闪光峰值（40ms）执行截帧（R-10 约束）
    await new Promise(r => setTimeout(r, 40));

    let frame = null;
    try {
      frame = await captureFrame(videoRef.current);
    } catch (err) {
      console.error('[ShutterButton] 截帧失败', err);
      showToast('error', '截帧失败，请重试');
      setPressed(false);
      if (flashEl) flashEl.style.display = 'none';
      return;
    }

    // 4. 保存截帧（传给仪式和结果页）
    // base64 字段格式：带 data URI 前缀（components 直接作为 img src 使用）
    setCapturedFrame(frame.base64);

    // 5. 等闪光动画结束（300ms），切换到仪式屏幕（R-11：此时摄像头流由仪式组件暂停）
    await new Promise(r => setTimeout(r, 260));
    setPressed(false);
    setScreen(SCREEN.RITUAL);
  }, [isActive, pressed, cooldown, videoRef, flashRef]);

  // 外圈样式
  const outerStyle = {
    width: OUTER_SIZE, height: OUTER_SIZE,
    borderRadius: '50%',
    border: isActive
      ? '2.5px solid rgba(255,255,255,0.90)'
      : '2px solid rgba(255,255,255,0.35)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: isActive ? 'pointer' : (cooldown ? 'not-allowed' : 'default'),
    transition: 'border-color 300ms, opacity 300ms',
    animation: isActive && !pressed ? 'shutter-pulse 1.6s ease-in-out infinite' : 'none',
    willChange: 'box-shadow',
    flexShrink: 0,
    WebkitTapHighlightColor: 'transparent',
  };

  // 内核样式
  const innerSize = pressed ? INNER_PRESSED : INNER_SIZE;
  const innerStyle = {
    width: innerSize, height: innerSize,
    borderRadius: '50%',
    background: isActive ? 'rgba(255,255,255,0.95)' : 'rgba(180,180,180,0.35)',
    transition: `width 80ms ease, height 80ms ease, background 300ms`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  return (
    <button
      aria-label={
        cooldown
          ? `冷却中，${cooldownSec}秒后可拍`
          : isActive
            ? '拍照'
            : '等待宠物入镜'
      }
      aria-disabled={!isActive}
      onTouchStart={handleTouchStart}
      onClick={handleShutter}
      style={outerStyle}
    >
      <div style={innerStyle}>
        {/* 冷却倒计时数字 */}
        {cooldown && cooldownSec > 0 && (
          <span
            className="text-caption"
            style={{ color: 'rgba(255,255,255,0.70)', userSelect: 'none' }}
          >
            {cooldownSec}
          </span>
        )}
      </div>
    </button>
  );
}
