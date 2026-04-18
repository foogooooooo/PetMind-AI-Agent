/**
 * useNetworkStatus.js — 网络状态监听 Hook
 *
 * 基于 networkService，在组件挂载/卸载时自动注册/注销监听器。
 * 将在线状态同步到 appStore 供全局使用。
 */
import { useEffect } from 'react';
import useAppStore from '../store/appStore.js';
import { startNetworkMonitor, stopNetworkMonitor, isOnline } from '../services/networkService.js';

export function useNetworkStatus() {
  const setIsOnline = useAppStore(s => s.setIsOnline);

  useEffect(() => {
    // 初始化时同步当前状态
    setIsOnline(isOnline());

    startNetworkMonitor({
      onOnline:  () => setIsOnline(true),
      onOffline: () => setIsOnline(false),
    });

    return () => stopNetworkMonitor();
  }, []);
}
