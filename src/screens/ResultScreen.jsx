/**
 * ResultScreen.jsx — 成果展示页（DEV-11 骨架版）
 *
 * 当前为第一阶段骨架实现：
 * - 显示截帧 + 独白气泡
 * - "再拍一张"按钮
 * - 底部保存/分享按钮（占位）
 *
 * 完整实现（MonologueBubble 气泡定位、Canvas 合成海报、Web Share API）
 * 将在 DEV-11/15 完整实现。
 */
import React, { useCallback } from 'react';
import useAppStore from '../store/appStore.js';
import { clearLastDetection } from '../services/compositionService.js';

// 情绪 Emoji 映射（DESIGN_SPEC §2.2）
const EMOTION_EMOJI = {
  cat: { happy:'😸', hungry:'😋', sleepy:'😴', curious:'🧐', angry:'😾', scared:'😱', contempt:'😒', playful:'🎮', anxious:'😰', unknown:'🌀' },
  dog: { happy:'🐶', hungry:'😋', sleepy:'😴', curious:'🧐', angry:'😤', scared:'😱', contempt:'😒', playful:'🎾', anxious:'😰', unknown:'🌀' },
};

export default function ResultScreen() {
  const capturedFrame   = useAppStore(s => s.capturedFrame);
  const snapshotResult  = useAppStore(s => s.snapshotResult);
  const showToast       = useAppStore(s => s.showToast);

  const handleRetake = useCallback(() => {
    clearLastDetection();
    useAppStore.getState().resetToComposition();
  }, []);

  const handleSave = useCallback(() => {
    // TODO: DEV-15 Canvas 合成海报
    showToast('info', '海报保存功能即将上线～长按图片可截图');
  }, []);

  const handleShare = useCallback(async () => {
    if (!navigator.share) {
      showToast('info', '长按图片可截图分享');
      return;
    }
    try {
      await navigator.share({
        title: '解读我家宠物的内心世界',
        text: snapshotResult?.monologue ?? '来自 PetMind 宠物灵魂摄影师',
      });
    } catch (err) {
      if (err.name !== 'AbortError') showToast('info', '分享已取消');
    }
  }, [snapshotResult]);

  // 获取首个宠物实体信息
  const firstPet = snapshotResult?.entities?.find(e => e.entity_type !== 'human');
  const petType  = firstPet?.entity_type ?? 'cat';
  const emotion  = firstPet?.emotion ?? 'unknown';
  const emoji    = EMOTION_EMOJI[petType]?.[emotion] ?? '🌀';
  const monologue = snapshotResult?.monologue ?? '……';
  const isOffline = snapshotResult?.monologue_source === 'offline_fallback';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--color-camera-bg)',
        overflow: 'hidden',
      }}
    >
      {/* 定格帧背景（全屏覆盖）*/}
      {capturedFrame && (
        <img
          src={capturedFrame}
          alt="灵魂照片"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      )}

      {/* 顶部工具栏 */}
      <div
        style={{
          position: 'absolute',
          top: 0, left: 0, right: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'calc(env(safe-area-inset-top, 0px) + 12px) 20px 12px',
          background: 'linear-gradient(to bottom, rgba(10,10,26,0.60) 0%, transparent 100%)',
          zIndex: 2,
        }}
      >
        <button
          onClick={handleRetake}
          aria-label="再拍一张"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: '8px 0',
            minWidth: 44, minHeight: 44,
            display: 'flex', alignItems: 'center', gap: '4px',
          }}
        >
          <span className="text-caption" style={{ color: 'rgba(255,255,255,0.85)' }}>
            ← 再拍一张
          </span>
        </button>

        <span className="text-title-m" style={{ color: '#FFFFFF' }}>PetMind</span>

        <div style={{ width: 44 }} />
      </div>

      {/* 独白气泡（简化版，DEV-12 将实现 bounding_box 定位）*/}
      <div
        role="status"
        aria-live="polite"
        aria-label={`宠物心声：${monologue}`}
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          maxWidth: '68vw',
          background: 'var(--color-bubble-bg)',
          border: '1px solid var(--color-bubble-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-bubble)',
          padding: '12px 16px',
          animation: 'bubble-in 300ms cubic-bezier(0.34,1.56,0.64,1) forwards',
          zIndex: 3,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          <span style={{ fontSize: '20px', flexShrink: 0 }}>{emoji}</span>
          <div>
            <p
              className="text-display"
              style={{
                color: 'var(--color-bubble-text)',
                wordBreak: 'break-all',
              }}
            >
              {monologue}
            </p>
            {isOffline && (
              <span style={{ fontSize: '12px', marginTop: '4px', display: 'block' }}>
                📴
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 底部操作栏（仪式结束后滑入）*/}
      <div
        style={{
          position: 'absolute',
          bottom: 0, left: 0, right: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          padding: '20px 24px',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
          background: 'linear-gradient(to top, rgba(10,10,26,0.80) 0%, transparent 100%)',
          animation: 'bar-slide-in 400ms cubic-bezier(0.34,1.56,0.64,1) 300ms both',
          zIndex: 2,
          willChange: 'transform',
        }}
      >
        {/* 保存按钮 */}
        <button
          onClick={handleSave}
          aria-label="保存灵魂照片"
          style={{
            width: 172, height: 52,
            background: 'var(--color-primary)',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 'var(--radius-lg)',
            cursor: 'pointer',
            flexShrink: 0,
          }}
          className="text-title-m"
        >
          ⬇ 保存灵魂照片
        </button>

        {/* 分享按钮 */}
        <button
          onClick={handleShare}
          aria-label="分享"
          style={{
            width: 52, height: 52,
            background: 'rgba(255,255,255,0.22)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            fontSize: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          📤
        </button>
      </div>
    </div>
  );
}
