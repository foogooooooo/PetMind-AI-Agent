/**
 * 网络状态监控服务
 * 监听 online/offline 事件，驱动 UI 在有网/无网之间自动切换
 * 无网时使用本地 OFFLINE_FALLBACK 静态独白库（promptConfig.js）
 */

let onlineCallback = null;
let offlineCallback = null;

/**
 * 启动网络状态监听
 * @param {object} callbacks
 * @param {Function} [callbacks.onOnline] - 网络恢复时调用
 * @param {Function} [callbacks.onOffline] - 网络断开时调用
 */
export function startNetworkMonitor({ onOnline, onOffline } = {}) {
  onlineCallback = onOnline ?? null;
  offlineCallback = onOffline ?? null;

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // 立即检查当前状态（App 启动时可能已处于离线状态）
  if (!navigator.onLine) {
    handleOffline();
  }
}

/**
 * 停止网络状态监听（组件卸载时调用）
 */
export function stopNetworkMonitor() {
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
  onlineCallback = null;
  offlineCallback = null;
}

/**
 * 同步获取当前网络状态
 * 注意：navigator.onLine 在某些浏览器上可能不精确（只能判断"有无网络连接"，
 * 不能判断"网络是否真正可用"）。对于精确判断，建议在 API 调用失败时补充判断。
 */
export function isOnline() {
  return navigator.onLine;
}

function handleOnline() {
  onlineCallback?.();
}

function handleOffline() {
  offlineCallback?.();
}
