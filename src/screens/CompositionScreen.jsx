/**
 * CompositionScreen.jsx — 构图辅助取景页（DEV-03）
 *
 * 这是用户打开 PetMind 后看到的第一个界面。
 * 全屏摄像头 + 取景框颜色引导 + 底部快门 = 拍照仪式的起点。
 *
 * 组件树（来自 DESIGN_SPEC §2.1）：
 *   <CompositionScreen>
 *     <CameraPreview />            ← 全屏摄像头流（z-index: 0）
 *     <ViewfinderGuide />          ← 构图辅助取景框（z-index: 1）
 *     <CompositionHintLabel />     ← 取景框下方文案（z-index: 1）
 *     <TopBar />                   ← 半透明浮层顶部工具栏（z-index: 2）
 *     <BottomBar>                  ← 底部操作栏（z-index: 2）
 *       <UploadButton />
 *       <ShutterButton />
 *     </BottomBar>
 *     <FlashOverlay />             ← 全屏白色闪光蒙层（按下快门时）
 *     <PermissionSheet />          ← 权限引导（仅 unknown/denied 时显示）
 *     <OnlineStatusPill />         ← 离线指示（仅离线时显示）
 *   </CompositionScreen>
 *
 * 关键约束：
 * - R-01：本地推理（useLocalDetection）和摄像头（useCamera）全部异步
 * - R-08：仪式期间停止本地推理（isActive=false）
 */
import React, { useRef, useCallback, useEffect, useState } from 'react';
import useAppStore, { COMPOSITION_STATE, SCREEN } from '../store/appStore.js';
import { useCamera } from '../hooks/useCamera.js';
import { useLocalDetection } from '../hooks/useLocalDetection.js';
import { useNetworkStatus } from '../hooks/useNetworkStatus.js';

import CameraPreview from '../components/composition/CameraPreview.jsx';
import ViewfinderGuide from '../components/composition/ViewfinderGuide.jsx';
import CompositionHintLabel from '../components/composition/CompositionHintLabel.jsx';
import ShutterButton from '../components/composition/ShutterButton.jsx';
import PermissionSheet from '../components/ui/PermissionSheet.jsx';
import OnlineStatusPill from '../components/ui/OnlineStatusPill.jsx';

export default function CompositionScreen() {
  const videoRef = useRef(null);  // 摄像头 video 元素
  const flashRef = useRef(null);  // 全屏白色闪光 div

  const cameraPermission  = useAppStore(s => s.cameraPermission);
  const localModelFailed  = useAppStore(s => s.localModelFailed);
  const compositionState  = useAppStore(s => s.compositionState);
  const shutterCooldown   = useAppStore(s => s.shutterCooldown);
  const toggleCamera      = useAppStore(s => s.toggleCameraFacing);
  const setShutterCooldown = useAppStore(s => s.setShutterCooldown);
  const screen            = useAppStore(s => s.screen);

  // 冷却期管理（"再拍一张"触发的 3s 冷却）
  useEffect(() => {
    if (!shutterCooldown) return;
    const ms = parseInt(import.meta.env.VITE_SNAPSHOT_COOLDOWN_MS) || 3000;
    const t = setTimeout(() => setShutterCooldown(false), ms);
    return () => clearTimeout(t);
  }, [shutterCooldown]);

  // 启动摄像头（仅在此屏幕激活时）
  useCamera(videoRef);

  // 启动本地推理（仪式/结果页时暂停，R-08）
  const isCompositionActive = screen === SCREEN.COMPOSITION;
  useLocalDetection(videoRef, isCompositionActive);

  // 网络状态监听
  useNetworkStatus();

  // 权限引导：允许摄像头
  const handleAllowCamera = useCallback(async () => {
    // 触发浏览器权限对话框（getUserMedia 会自动弹出，无需额外处理）
    // useCamera 内部的 initCamera 已经处理了这个流程
    // 这里主要用于 PermissionSheet 的"允许"按钮事件
  }, []);

  // 切换到相册上传模式（P0 备选入口）
  const handleUseUpload = useCallback(() => {
    // TODO: 实现上传模式（DEV-14），当前阶段先跳转到 Composition 的上传按钮
    console.log('[CompositionScreen] 上传模式待实现');
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--color-camera-bg)',
        overflow: 'hidden',
      }}
    >
      {/* ── 层 0：全屏摄像头流 ─────────────────────────────── */}
      <CameraPreview videoRef={videoRef} />

      {/* ── 层 1：构图辅助叠加层 ─────────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none', // 取景框本身不拦截事件
        }}
      >
        <ViewfinderGuide
          state={compositionState}
          modelFailed={localModelFailed}
        />

        {/* 提示文案：取景框下方 12px，水平居中 */}
        <div
          style={{
            position: 'absolute',
            // 取景框底部位置：top(40%) + height/2(29%) = 69% 的 vh，再加 12px
            top: 'calc(40vh + 29vh + 12px)',
            left: 0, right: 0,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <CompositionHintLabel modelFailed={localModelFailed} />
        </div>
      </div>

      {/* ── 层 2：顶部工具栏 ─────────────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          top: 0, left: 0, right: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'calc(env(safe-area-inset-top, 0px) + 12px) 20px 12px',
          background: 'linear-gradient(to bottom, rgba(10,10,26,0.60) 0%, transparent 100%)',
        }}
      >
        {/* App Logo */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span
            className="text-title-m"
            style={{ color: '#FFFFFF', letterSpacing: '0.5px' }}
          >
            PetMind
          </span>
          <span
            className="text-micro"
            style={{ color: 'rgba(255,255,255,0.60)' }}
          >
            宠物灵魂摄影师
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* 离线状态指示 */}
          <OnlineStatusPill />

          {/* 前后置切换按钮（44×44px 可点击区）*/}
          <button
            aria-label="切换摄像头"
            onClick={toggleCamera}
            style={{
              width: 44, height: 44,
              background: 'rgba(255,255,255,0.18)',
              border: 'none',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
              backdropFilter: 'blur(8px)',
            }}
          >
            🔄
          </button>
        </div>
      </div>

      {/* ── 层 2：底部操作栏 ─────────────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          bottom: 0, left: 0, right: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)',
          paddingTop: '20px',
          paddingLeft: '40px',
          paddingRight: '40px',
          background: 'linear-gradient(to top, rgba(10,10,26,0.60) 0%, transparent 100%)',
        }}
      >
        {/* 左侧：相册上传按钮（48×48px）*/}
        <button
          aria-label="从相册选择照片"
          onClick={handleUseUpload}
          style={{
            width: 48, height: 48,
            background: 'rgba(255,255,255,0.18)',
            border: 'none',
            borderRadius: '50%',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '22px',
            backdropFilter: 'blur(8px)',
          }}
        >
          🖼️
        </button>

        {/* 中央：快门按钮（80×80px，主操作）*/}
        <ShutterButton
          videoRef={videoRef}
          flashRef={flashRef}
          cooldown={shutterCooldown}
        />

        {/* 右侧：对称占位（44×44px，P2 预留）*/}
        <div style={{ width: 44, height: 44 }} aria-hidden="true" />
      </div>

      {/* ── 层 3：全屏白色闪光蒙层（按下快门时显示）── */}
      <div
        ref={flashRef}
        aria-hidden="true"
        style={{
          display: 'none',
          position: 'fixed',
          inset: 0,
          background: '#FFFFFF',
          zIndex: 9999,
          pointerEvents: 'none',
        }}
      />

      {/* ── 权限弹层（首次或被拒时显示）── */}
      {cameraPermission !== 'granted' && (
        <PermissionSheet
          mode={cameraPermission === 'denied' ? 'denied' : 'request'}
          onAllow={handleAllowCamera}
          onUseUpload={handleUseUpload}
        />
      )}
    </div>
  );
}
