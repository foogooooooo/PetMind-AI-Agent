/**
 * appStore.js — PetMind 全局状态管理（Zustand）
 *
 * 状态流转：
 *   composition（构图取景）→ ritual（读心仪式）→ result（成果展示）
 *
 * 设计原则：
 * - 仅在 store 中存放跨组件需要共享的状态
 * - 单次快照的局部 UI 状态（如动画进度）留在组件内部管理
 */
import { create } from 'zustand';

/** 应用主屏幕枚举 */
export const SCREEN = {
  COMPOSITION: 'composition',  // 构图取景页（摄像头预览 + 取景框）
  RITUAL:      'ritual',       // 读心仪式（全屏动画，等待 AI 返回）
  RESULT:      'result',       // 成果展示（静态照片 + 独白气泡）
  UPLOAD:      'upload',       // 相册上传模式
};

/** 构图状态枚举（对应 DESIGN_SPEC §2.1 取景框4状态）*/
export const COMPOSITION_STATE = {
  NO_PET:    'vf_no_pet',
  TOO_SMALL: 'vf_too_small',
  PARTIAL:   'vf_partial',
  READY:     'vf_ready',
};

const useAppStore = create((set, get) => ({
  // ── 当前屏幕 ──────────────────────────────────────────────
  screen: SCREEN.COMPOSITION,
  setScreen: (screen) => set({ screen }),

  // ── 摄像头相关 ────────────────────────────────────────────
  cameraFacing: 'environment',    // 'environment'（后置）| 'user'（前置）
  cameraReady: false,             // 摄像头是否初始化完成
  cameraPermission: 'unknown',    // 'unknown' | 'granted' | 'denied'
  toggleCameraFacing: () =>
    set(s => ({ cameraFacing: s.cameraFacing === 'environment' ? 'user' : 'environment' })),
  setCameraReady: (ready) => set({ cameraReady: ready }),
  setCameraPermission: (perm) => set({ cameraPermission: perm }),

  // ── 构图辅助状态 ──────────────────────────────────────────
  compositionState: COMPOSITION_STATE.NO_PET,
  lastDetection: null,            // 本地模型最后一次检测结果（缓存，供仪式使用）
  localModelFailed: false,        // TF.js 模型加载失败标记
  setCompositionState: (state) => set({ compositionState: state }),
  setLastDetection: (det) => set({ lastDetection: det }),
  setLocalModelFailed: (failed) => set({ localModelFailed: failed }),

  // ── 快照冷却 ──────────────────────────────────────────────
  shutterCooldown: false,         // 仪式完成后 3s 冷却期
  setShutterCooldown: (v) => set({ shutterCooldown: v }),

  // ── 仪式与结果数据 ────────────────────────────────────────
  capturedFrame: null,            // 截帧 base64（仪式 + 结果页背景）
  snapshotResult: null,           // SnapshotResult（Step 1 + Step 2 返回值）
  setCapturedFrame: (frame) => set({ capturedFrame: frame }),
  setSnapshotResult: (result) => set({ snapshotResult: result }),

  // ── 网络状态 ──────────────────────────────────────────────
  isOnline: true,
  setIsOnline: (online) => set({ isOnline: online }),

  // ── 全局 Toast ────────────────────────────────────────────
  toast: null,                    // { type: 'error'|'warning'|'info', message: string } | null
  showToast: (type, message) => {
    set({ toast: { type, message } });
    // 4 秒后自动消失
    setTimeout(() => {
      if (get().toast?.message === message) set({ toast: null });
    }, 4000);
  },
  hideToast: () => set({ toast: null }),

  // ── 重置到初始构图状态 ────────────────────────────────────
  // 用于"再拍一张"逻辑
  resetToComposition: () => set({
    screen:          SCREEN.COMPOSITION,
    capturedFrame:   null,
    snapshotResult:  null,
    shutterCooldown: true,  // 再拍需要进入 3s 冷却
  }),
}));

export default useAppStore;
