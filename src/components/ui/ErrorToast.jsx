/**
 * ErrorToast.jsx — 顶部 Toast 通知条（DESIGN_SPEC §2.5）
 *
 * 三种类型：error（红）/ warning（黄）/ info（蓝）
 * 自动 4 秒消失（由 appStore.showToast 控制），点击 × 可提前关闭
 */
import React, { useEffect, useState } from 'react';
import useAppStore from '../../store/appStore.js';

const TYPE_STYLES = {
  error:   { bg: 'rgba(45,0,0,0.92)',   border: 'var(--color-error)',   icon: '⚠️' },
  warning: { bg: 'rgba(42,32,0,0.92)', border: 'var(--color-warning)', icon: '⚡' },
  info:    { bg: 'rgba(0,26,45,0.92)', border: 'var(--color-info)',    icon: 'ℹ️' },
};

export default function ErrorToast() {
  const toast    = useAppStore(s => s.toast);
  const hideToast = useAppStore(s => s.hideToast);
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (toast) {
      setExiting(false);
      setVisible(true);
    } else if (visible) {
      setExiting(true);
      const t = setTimeout(() => setVisible(false), 220);
      return () => clearTimeout(t);
    }
  }, [toast]);

  if (!visible) return null;

  const style = TYPE_STYLES[toast?.type] ?? TYPE_STYLES.info;

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: 'fixed',
        top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        left: '16px',
        right: '16px',
        zIndex: 9998,
        background: style.bg,
        borderLeft: `4px solid ${style.border}`,
        borderRadius: 'var(--radius-md)',
        padding: '12px 16px',
        minHeight: '52px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        animation: exiting
          ? 'toast-out 220ms ease-in forwards'
          : 'toast-in 280ms cubic-bezier(0.34,1.56,0.64,1) forwards',
        backdropFilter: 'blur(8px)',
        willChange: 'transform',
      }}
    >
      <span style={{ fontSize: '16px', flexShrink: 0 }}>{style.icon}</span>
      <span
        className="text-body"
        style={{ color: 'var(--color-text-inverse)', flex: 1 }}
      >
        {toast?.message}
      </span>
      <button
        aria-label="关闭提示"
        onClick={hideToast}
        style={{
          background: 'none',
          border: 'none',
          color: 'rgba(255,255,255,0.60)',
          cursor: 'pointer',
          padding: '4px',
          fontSize: '16px',
          flexShrink: 0,
          lineHeight: 1,
        }}
      >
        ×
      </button>
    </div>
  );
}
