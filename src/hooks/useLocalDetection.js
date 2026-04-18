/**
 * useLocalDetection.js — 本地 TF.js 推理 Hook
 *
 * 封装 localDetectionService 的推理循环管理：
 * - 摄像头就绪后自动启动推理
 * - 仪式期间（isRitual=true）暂停推理（R-08：节省 CPU/GPU）
 * - 组件卸载时清理资源
 *
 * 依赖：localDetectionService + compositionService + appStore
 */
import { useEffect, useRef } from 'react';
import useAppStore from '../store/appStore.js';
import { calcCompositionState } from '../services/compositionService.js';

// localDetectionService 的取景框归一化坐标常量
// DESIGN_SPEC §2.1：宽 85% × 高 58%，垂直居中偏上（40%位置）
const VIEWFINDER_NORM = {
  x:      (1 - 0.85) / 2,     // 0.075
  y:      0.40 - 0.58 / 2,    // 0.11
  width:  0.85,
  height: 0.58,
};

/**
 * @param {React.RefObject<HTMLVideoElement>} videoRef
 * @param {boolean} isActive - 是否应该运行推理（仪式期间传 false）
 */
export function useLocalDetection(videoRef, isActive = true) {
  const cameraReady        = useAppStore(s => s.cameraReady);
  const setCompositionState = useAppStore(s => s.setCompositionState);
  const setLastDetection   = useAppStore(s => s.setLastDetection);
  const setLocalModelFailed = useAppStore(s => s.setLocalModelFailed);
  const localModelFailed   = useAppStore(s => s.localModelFailed);

  // 用 ref 存储模块引用（避免 import 导致 HMR 问题）
  const serviceRef = useRef(null);
  const modelLoadedRef = useRef(false);

  // 初始化本地模型（只执行一次）
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        // 动态 import 避免阻塞首屏（TF.js 有一定加载时间）
        const svc = await import('../services/localDetectionService.js');
        serviceRef.current = svc;

        await svc.initLocalModel();

        if (!cancelled) {
          modelLoadedRef.current = true;
          // 注册构图变化回调
          svc.on('onCompositionChange', ({ detectionResult }) => {
            const newState = calcCompositionState(detectionResult, VIEWFINDER_NORM);
            setCompositionState(newState);
            if (detectionResult) setLastDetection(detectionResult);
          });
          svc.on('onModelError', () => {
            setLocalModelFailed(true);
          });
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('[useLocalDetection] 本地模型加载失败，降级模式', err);
          setLocalModelFailed(true);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
      serviceRef.current?.disposeModel?.();
    };
  }, []);

  // 控制推理循环的启停
  useEffect(() => {
    const svc = serviceRef.current;
    if (!svc || !modelLoadedRef.current || !videoRef.current) return;
    if (localModelFailed) return;

    if (cameraReady && isActive) {
      svc.startInferenceLoop(videoRef.current);
    } else {
      svc.stopInferenceLoop?.();
    }

    return () => {
      svc.stopInferenceLoop?.();
    };
  }, [cameraReady, isActive, localModelFailed]);
}
