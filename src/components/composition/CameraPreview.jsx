/**
 * CameraPreview.jsx — 全屏摄像头实时流（DESIGN_SPEC §2.1）
 *
 * 特点：
 * - position: fixed, inset: 0（全屏，不受父容器限制）
 * - object-fit: cover（等比裁剪填满屏幕）
 * - 前置摄像头时水平镜像（符合自拍直觉）
 * - 仅渲染 video 元素，摄像头管理由 useCamera Hook 负责
 */
import React from 'react';
import useAppStore from '../../store/appStore.js';

/**
 * @param {object} props
 * @param {React.RefObject<HTMLVideoElement>} props.videoRef - 由父组件传入，供 Hook 绑定
 */
export default function CameraPreview({ videoRef }) {
  const cameraFacing = useAppStore(s => s.cameraFacing);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline          // iOS Safari 必须加，否则全屏播放
      muted                // 不采集音频
      aria-hidden="true"   // 屏幕阅读器不需要读取视频流
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        // 前置摄像头（自拍）时水平镜像
        transform: cameraFacing === 'user' ? 'scaleX(-1)' : 'none',
        background: 'var(--color-camera-bg)', // 摄像头初始化前的占位色
        zIndex: 0,
      }}
    />
  );
}
