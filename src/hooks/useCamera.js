/**
 * useCamera.js — 摄像头管理 Hook
 *
 * 封装摄像头初始化、权限状态、前后切换逻辑。
 * 组件只需传入 videoRef，其余由 Hook 管理。
 *
 * 依赖：cameraService + appStore（权限状态、facing 方向）
 */
import { useEffect, useRef, useCallback } from 'react';
import useAppStore from '../store/appStore.js';
import { initCamera, stopCamera, switchCamera } from '../services/cameraService.js';

/**
 * @param {React.RefObject<HTMLVideoElement>} videoRef - video 元素的 ref
 * @returns {{ flip: Function }}
 */
export function useCamera(videoRef) {
  const cameraFacing   = useAppStore(s => s.cameraFacing);
  const setCameraReady = useAppStore(s => s.setCameraReady);
  const setCameraPermission = useAppStore(s => s.setCameraPermission);
  const showToast      = useAppStore(s => s.showToast);

  // 启动摄像头
  useEffect(() => {
    if (!videoRef.current) return;

    let cancelled = false; // 防止组件卸载后继续执行异步操作

    const start = async () => {
      try {
        await initCamera(videoRef.current, cameraFacing);
        if (!cancelled) {
          setCameraPermission('granted');
          setCameraReady(true);
        }
      } catch (err) {
        if (cancelled) return;

        if (err.name === 'NotAllowedError') {
          // 用户拒绝权限或浏览器策略阻止
          setCameraPermission('denied');
        } else if (err.name === 'NotFoundError') {
          // 设备无摄像头
          setCameraPermission('denied');
          showToast('info', '此设备无摄像头，请使用照片上传模式');
        } else {
          showToast('error', '摄像头启动失败，请刷新页面重试');
        }
        console.error('[useCamera] 摄像头初始化失败', err);
      }
    };

    start();

    return () => {
      cancelled = true;
      stopCamera();
      setCameraReady(false);
    };
  }, [cameraFacing]); // cameraFacing 变化时重新初始化（前后切换）

  // 切换前后置（调用方通过 store 更新 cameraFacing 即可，无需直接调用此函数）
  const flip = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      await switchCamera(videoRef.current);
    } catch (err) {
      showToast('error', '切换摄像头失败');
    }
  }, []);

  return { flip };
}
