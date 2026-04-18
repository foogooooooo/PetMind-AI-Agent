/**
 * App.jsx — 根组件 & 屏幕路由
 *
 * PetMind 的状态流转完全由 Zustand store 的 `screen` 字段驱动，
 * 不使用 react-router（单页全屏 PWA，无 URL 导航需求）。
 *
 * 屏幕切换：
 *   CompositionScreen → [快门] → RitualScreen → [Reveal] → ResultScreen
 *                                                          → [再拍] → CompositionScreen
 */
import React, { useEffect } from 'react';
import useAppStore, { SCREEN } from './store/appStore.js';
import CompositionScreen from './screens/CompositionScreen.jsx';
import RitualScreen from './screens/RitualScreen.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import ErrorToast from './components/ui/ErrorToast.jsx';
import { preloadSounds } from './services/audioService.js';

export default function App() {
  const screen = useAppStore(s => s.screen);

  // App 挂载后预加载音效文件（不创建 AudioContext，等用户手势）
  useEffect(() => {
    preloadSounds();
  }, []);

  return (
    <>
      {/* 主屏幕切换（条件渲染保留 DOM，避免重新初始化摄像头）*/}
      <div style={{ display: screen === SCREEN.COMPOSITION ? 'contents' : 'none' }}>
        <CompositionScreen />
      </div>
      {screen === SCREEN.RITUAL && <RitualScreen />}
      {screen === SCREEN.RESULT && <ResultScreen />}

      {/* 全局 Toast（浮在所有屏幕上方）*/}
      <ErrorToast />
    </>
  );
}
