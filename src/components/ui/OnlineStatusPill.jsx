/**
 * OnlineStatusPill.jsx — 离线状态胶囊指示器（DESIGN_SPEC §2.1）
 * 仅在 isOnline=false 时显示，提示用户处于离线模式。
 */
import React from 'react';
import useAppStore from '../../store/appStore.js';

export default function OnlineStatusPill() {
  const isOnline = useAppStore(s => s.isOnline);
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-label="当前处于离线模式"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        background: 'var(--color-offline-bg)',
        color: 'var(--color-offline-text)',
        borderRadius: 'var(--radius-pill)',
        padding: '4px 10px',
        backdropFilter: 'blur(8px)',
      }}
    >
      <span style={{ fontSize: '12px' }}>📴</span>
      <span className="text-micro">离线模式</span>
    </div>
  );
}
