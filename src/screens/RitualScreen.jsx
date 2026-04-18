/**
 * RitualScreen.jsx — 读心仪式屏幕（DEV-07 骨架版）
 *
 * 当前为第一阶段骨架实现：
 * - 显示定格帧作为背景
 * - Phase 1 暗房显影动画（基础版）
 * - 并行启动 snapshotService（两步 AI 调用）
 * - 完成后切换到 ResultScreen
 *
 * 完整的仪式动画（Emoji 轮盘、激光扫描、打字机等）将在 DEV-07/08 完整实现。
 */
import React, { useEffect, useRef, useCallback } from 'react';
import useAppStore, { SCREEN } from '../store/appStore.js';
import { getLastDetection } from '../services/compositionService.js';
import { playSound } from '../services/audioService.js';
import { haptic, HAPTIC } from '../hooks/useHaptic.js';

export default function RitualScreen() {
  const capturedFrame    = useAppStore(s => s.capturedFrame);
  const setScreen        = useAppStore(s => s.setScreen);
  const setSnapshotResult = useAppStore(s => s.setSnapshotResult);
  const setShutterCooldown = useAppStore(s => s.setShutterCooldown);
  const showToast        = useAppStore(s => s.showToast);
  const isOnline         = useAppStore(s => s.isOnline);

  const abortRef = useRef(null); // AbortController，点击"再拍"时 abort（R-04）

  // "再拍一张"（中止仪式，回到构图页）
  const handleRetake = useCallback(() => {
    abortRef.current?.abort();
    useAppStore.getState().resetToComposition();
  }, []);

  // 启动 AI 分析（两步调用）
  useEffect(() => {
    // 从截帧中提取纯 base64（去掉 data URI 前缀）
    const base64 = capturedFrame?.replace(/^data:image\/\w+;base64,/, '') ?? null;
    const localHint = getLastDetection();

    // 离线模式：直接使用本地兜底
    if (!isOnline || !base64) {
      handleOffline();
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      try {
        // 动态 import（避免阻塞首屏渲染）
        const { analyzeSnapshot } = await import('../services/snapshotService.js');
        const result = await analyzeSnapshot(base64, localHint, controller.signal);

        if (controller.signal.aborted) return;

        setSnapshotResult(result);
        // 气泡弹出音效 + 触觉（Reveal 时机）
        playSound('pop', 0.85);
        haptic(HAPTIC.REVEAL_NORMAL);
        setShutterCooldown(true);
        setScreen(SCREEN.RESULT);

      } catch (err) {
        if (controller.signal.aborted) return;

        if (err.name === 'TimeoutError' || err.name === 'ApiError') {
          showToast('error', '网络不稳定，请稍后再试');
          setTimeout(() => useAppStore.getState().resetToComposition(), 1500);
        } else {
          // 其他错误降级到离线兜底
          handleOffline();
        }
      }
    };

    run();

    return () => controller.abort();
  }, []);

  // 离线/API 失败时：使用 OFFLINE_FALLBACK，仪式照常完成
  const handleOffline = useCallback(() => {
    // 模拟仪式时长（至少 5s 让用户感受仪式感）
    const t = setTimeout(() => {
      const fallbackResult = buildOfflineResult();
      setSnapshotResult(fallbackResult);
      playSound('pop', 0.85);
      haptic(HAPTIC.REVEAL_NORMAL);
      setShutterCooldown(true);
      setScreen(SCREEN.RESULT);
    }, 5000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'var(--color-camera-bg)',
        overflow: 'hidden',
      }}
    >
      {/* 定格帧背景 */}
      {capturedFrame && (
        <img
          src={capturedFrame}
          alt="捕获的画面"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'grayscale(80%) brightness(45%)',
          }}
        />
      )}

      {/* Phase 1：暗房显影（显影层覆盖在灰暗底图上，逐渐展开）*/}
      {capturedFrame && (
        <img
          src={capturedFrame}
          alt=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            animation: 'develop-reveal 1800ms ease-in-out forwards',
            animationDelay: '200ms',
            willChange: 'clip-path',
          }}
        />
      )}

      {/* 仪式暗色蒙层 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(10,10,26,0.50)',
          animation: 'ritual-overlay-in 250ms ease-out forwards',
        }}
      />

      {/* 底部状态文案（Phase 1）*/}
      <div
        style={{
          position: 'absolute',
          bottom: '20%',
          left: 0, right: 0,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div style={{
          background: 'rgba(0,0,0,0.45)',
          borderRadius: 'var(--radius-pill)',
          padding: '5px 14px',
        }}>
          <span
            className="text-caption"
            style={{ color: 'rgba(255,255,255,0.85)' }}
          >
            📷 正在读取灵魂...
          </span>
        </div>
      </div>

      {/* 顶部：再拍一张按钮（R-03：仪式期间保持可点击）*/}
      <button
        onClick={handleRetake}
        aria-label="取消，再拍一张"
        style={{
          position: 'absolute',
          top: 'calc(env(safe-area-inset-top, 0px) + 16px)',
          left: '20px',
          background: 'rgba(255,255,255,0.18)',
          border: 'none',
          borderRadius: 'var(--radius-pill)',
          padding: '8px 16px',
          color: 'rgba(255,255,255,0.85)',
          cursor: 'pointer',
          backdropFilter: 'blur(8px)',
          zIndex: 10,
        }}
        className="text-caption"
      >
        ← 再拍一张
      </button>
    </div>
  );
}

/**
 * 构建离线兜底结果（当 API 不可用时）
 * 从 promptConfig.js 的 OFFLINE_FALLBACK 随机取独白
 */
function buildOfflineResult() {
  // 动态 require 常量文件
  try {
    const { OFFLINE_FALLBACK } = require('../constants/promptConfig.js');
    const petType = 'cat';  // 离线时无法判断，默认猫
    const emotion = 'unknown';
    const pool = OFFLINE_FALLBACK?.[petType]?.[emotion] ?? ['……'];
    const monologue = pool[Math.floor(Math.random() * pool.length)];
    return {
      scene_type: 'solo_pet',
      pet_detected: true,
      frame_quality: 'good',
      entities: [{ entity_id: 1, entity_type: petType, emotion, confidence: 0, bounding_box: { x: 0.15, y: 0.10, width: 0.70, height: 0.80 } }],
      contrast_detected: false,
      monologue,
      monologue_source: 'offline_fallback',
    };
  } catch {
    return {
      scene_type: 'solo_pet',
      pet_detected: true,
      frame_quality: 'good',
      entities: [{ entity_id: 1, entity_type: 'cat', emotion: 'unknown', confidence: 0, bounding_box: { x: 0.15, y: 0.10, width: 0.70, height: 0.80 } }],
      contrast_detected: false,
      monologue: '……算了，懒得解释。',
      monologue_source: 'offline_fallback',
    };
  }
}
