/**
 * main.jsx — PetMind 应用入口
 * 注册 PWA Service Worker（由 vite-plugin-pwa 自动生成）
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';

// 设计 Token 必须最先加载（其他 CSS 依赖这些变量）
import './styles/tokens.css';
import './styles/animations.css';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
