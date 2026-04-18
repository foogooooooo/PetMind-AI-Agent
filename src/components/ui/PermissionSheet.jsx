/**
 * PermissionSheet.jsx — 摄像头权限引导底部弹层（DESIGN_SPEC §2.4）
 *
 * 两种状态：
 * - request：首次请求权限（底部弹层，解释用途）
 * - denied：权限被拒绝（全屏引导去设置）
 *
 * 安全约束：点击遮罩不关闭弹层（用户必须主动做选择）
 */
import React, { useCallback } from 'react';
import useAppStore from '../../store/appStore.js';
import { SCREEN } from '../../store/appStore.js';

/**
 * @param {object} props
 * @param {'request' | 'denied'} props.mode
 * @param {Function} props.onAllow     - 允许使用摄像头
 * @param {Function} props.onUseUpload - 切换到相册上传模式
 */
export default function PermissionSheet({ mode, onAllow, onUseUpload }) {
  if (mode === 'denied') {
    return <PermissionDenied onUseUpload={onUseUpload} />;
  }
  return <PermissionRequest onAllow={onAllow} onUseUpload={onUseUpload} />;
}

function PermissionRequest({ onAllow, onUseUpload }) {
  return (
    <>
      {/* 背景遮罩（不可点击关闭）*/}
      <div style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.50)',
        zIndex: 9000,
      }} />

      {/* 底部弹层 */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="摄像头权限请求"
        style={{
          position: 'fixed',
          bottom: 0, left: 0, right: 0,
          zIndex: 9001,
          background: '#FFFFFF',
          borderRadius: 'var(--radius-xl) var(--radius-xl) 0 0',
          padding: 'var(--space-3) var(--space-6) 0',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + var(--space-6))',
          animation: 'sheet-in 300ms ease-out',
          willChange: 'transform',
        }}
      >
        {/* 拖拽把手 */}
        <div style={{
          width: 40, height: 4,
          background: 'var(--color-border)',
          borderRadius: 'var(--radius-pill)',
          margin: '0 auto var(--space-5)',
        }} />

        {/* 插画区（占位 SVG）*/}
        <div style={{
          width: 140, height: 140,
          margin: '0 auto var(--space-5)',
          background: 'var(--color-primary-10)',
          borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '56px',
        }}>
          📷
        </div>

        <h2 className="text-title-l" style={{ textAlign: 'center', marginBottom: 'var(--space-3)' }}>
          PetMind 需要使用你的摄像头
        </h2>

        <p className="text-body" style={{
          textAlign: 'center',
          color: 'var(--color-text-secondary)',
          marginBottom: 'var(--space-6)',
          lineHeight: 1.6,
        }}>
          我们仅将画面发送给 AI 分析，<br />
          不存储在任何服务器上，<br />
          分析完成后即刻丢弃。
        </p>

        {/* 主按钮：允许 */}
        <button
          onClick={onAllow}
          style={{
            width: '100%', height: 56,
            background: 'var(--color-primary)',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 'var(--radius-lg)',
            cursor: 'pointer',
            marginBottom: 'var(--space-3)',
          }}
          className="text-title-m"
        >
          允许使用摄像头
        </button>

        {/* 次按钮：上传代替 */}
        <button
          onClick={onUseUpload}
          style={{
            width: '100%', height: 56,
            background: 'transparent',
            color: 'var(--color-text-primary)',
            border: '1.5px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            cursor: 'pointer',
            marginBottom: 'var(--space-5)',
          }}
          className="text-title-m"
        >
          使用照片上传代替
        </button>

        {/* 法律链接 */}
        <div style={{ textAlign: 'center', display: 'flex', gap: 'var(--space-5)', justifyContent: 'center' }}>
          <a href="#privacy" className="text-caption" style={{ color: 'var(--color-primary)', textDecoration: 'none' }}>
            隐私政策
          </a>
          <a href="#terms" className="text-caption" style={{ color: 'var(--color-primary)', textDecoration: 'none' }}>
            用户协议
          </a>
        </div>
      </div>
    </>
  );
}

function PermissionDenied({ onUseUpload }) {
  const openSettings = useCallback(() => {
    // 尝试跳转系统设置（仅部分 Android 支持）
    // iOS 用户需手动进入设置
    alert('请在手机设置中开启 PetMind 的摄像头权限，或使用照片上传模式体验 AI 识别。');
  }, []);

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'var(--color-camera-bg)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: 'var(--space-8)',
      zIndex: 9000,
    }}>
      <div style={{ fontSize: '80px', marginBottom: 'var(--space-6)' }}>🔒</div>

      <h2 className="text-title-l" style={{
        color: 'var(--color-text-inverse)',
        textAlign: 'center',
        marginBottom: 'var(--space-4)',
      }}>
        需要摄像头权限
      </h2>

      <p className="text-body" style={{
        color: 'rgba(255,255,255,0.70)',
        textAlign: 'center',
        marginBottom: 'var(--space-8)',
        lineHeight: 1.6,
      }}>
        请在手机设置中开启 PetMind 的摄像头权限，<br />
        或使用照片上传模式体验 AI 识别。
      </p>

      <button
        onClick={openSettings}
        style={{
          width: '100%', height: 56,
          background: 'var(--color-primary)',
          color: '#FFFFFF', border: 'none',
          borderRadius: 'var(--radius-lg)',
          cursor: 'pointer',
          marginBottom: 'var(--space-3)',
        }}
        className="text-title-m"
      >
        去设置开启
      </button>

      <button
        onClick={onUseUpload}
        style={{
          width: '100%', height: 56,
          background: 'transparent',
          color: 'rgba(255,255,255,0.85)',
          border: '1.5px solid rgba(255,255,255,0.30)',
          borderRadius: 'var(--radius-lg)',
          cursor: 'pointer',
        }}
        className="text-title-m"
      >
        使用照片上传
      </button>
    </div>
  );
}
