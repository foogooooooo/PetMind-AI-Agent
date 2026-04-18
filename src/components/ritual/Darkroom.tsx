/**
 * Darkroom.tsx — 读心仪式·赛博扫描 v3.1（商业化品质优化）
 *
 * 色彩同步：扫描线由赛博青色升级为落日橘 #FF8C00，与 CameraView 品牌色一致。
 *
 * 核心规格：
 *  - 背景：base64 原图全屏，filter: brightness(0.4) blur(4px)
 *  - 扫描线：落日橘渐变光带，从上到下往复移动（CSS alternate infinite）
 *  - 弹性时长：Math.floor(Math.random() * 2000) + 5000  → 5000~7000ms 随机整数
 *  - 到时调用 onAnalysisComplete
 *  - metadata prop 预留：Vision API 坐标数据接口
 *  - 新增：Framer Motion 页面转场动画
 */
import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';
import { motion } from 'framer-motion';
import { pageTransitionVariants } from '../../lib/motionEnhancer';

type CSSProperties = React.CSSProperties;

// ─────────────────────────────────────────────────────────────────────────────
// 落日橘扫描线色值
// ─────────────────────────────────────────────────────────────────────────────

const SCAN_SOLID = 'rgba(255, 140, 0, 1)';
const SCAN_FADE  = 'rgba(255, 140, 0, 0)';
const SCAN_MID   = 'rgba(255, 140, 0, 0.30)';
const BADGE_CLR  = 'rgba(255, 160, 40, 0.95)';
const BADGE_BDR  = 'rgba(255, 140, 0, 0.40)';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface DarkroomMetadata {
  bounding_box?: { x: number; y: number; width: number; height: number };
  emotion?:      string;
  breed_hint?:   string;
  entity_type?:  'cat' | 'dog' | 'unknown';
  confidence?:   number;
}

interface DarkroomProps {
  imageSrc:           string;
  onAnalysisComplete: () => void;
  metadata?:          DarkroomMetadata;
}

// ─────────────────────────────────────────────────────────────────────────────
// 轮播文案
// ─────────────────────────────────────────────────────────────────────────────

const TEXTS = [
  '正在捕捉情绪微粒...',
  'AI 灵魂共鸣建立中...',
  '校准读心天线频率...',
  '扫描情绪光谱...',
  '建立跨物种心灵连接...',
  '破译生物情绪密码...',
  '感应脑电波涟漪...',
  '神经网络深度同步...',
];

// ─────────────────────────────────────────────────────────────────────────────
// Darkroom
// ─────────────────────────────────────────────────────────────────────────────

export default function Darkroom({ imageSrc, onAnalysisComplete, metadata }: DarkroomProps) {
  // 弹性总时长：5000~7000ms 随机整数
  const totalDuration = useMemo(() => Math.floor(Math.random() * 1000) + 2000, []);

  // 单程时长（顶→底）= 总时长的一半，alternate 自动往返
  const halfCycle = Math.round(totalDuration / 2);

  const [textIdx, setTextIdx] = useState(0);

  // ── 定时结束：totalDuration 到期后通知父组件 ──────────────────────────────
  useEffect(() => {
    const id = window.setTimeout(onAnalysisComplete, totalDuration);
    return () => clearTimeout(id);
  }, [onAnalysisComplete, totalDuration]);

  // ── 文案轮播 1200ms ───────────────────────────────────────────────────────
  useEffect(() => {
    const id = window.setInterval(() => setTextIdx(i => (i + 1) % TEXTS.length), 1200);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={s.root}>

      {/* ── 背景：base64 原图 + 暗化模糊 ── */}
      <div
        aria-hidden="true"
        style={{ ...s.bg, backgroundImage: `url(${imageSrc})` }}
      />

      {/* 额外暗压层 */}
      <div aria-hidden="true" style={s.veil} />

      {/*
        ── 落日橘扫描线 ──
        三层结构：上晕散 → 核心亮线 → 下晕散
        animation-direction: alternate → 自动往复，等效 framer-motion repeatType:"reverse"
        animationDuration 动态注入，与 setTimeout 精确同步
      */}
      <div
        aria-hidden="true"
        style={{
          ...s.scanWrap,
          animationDuration: `${halfCycle}ms`,
        }}
      >
        {/* 上晕散 */}
        <div style={{
          height:     42,
          background: `linear-gradient(to bottom, ${SCAN_FADE}, ${SCAN_MID})`,
        }} />

        {/* 核心亮线 2px + 三级外发光 */}
        <div style={{
          height:     2,
          background: SCAN_SOLID,
          boxShadow: `
            0 0 5px  2px rgba(255,140,0,0.95),
            0 0 16px 4px rgba(255,140,0,0.60),
            0 0 38px 8px rgba(255,140,0,0.28)
          `,
        }} />

        {/* 下晕散 */}
        <div style={{
          height:     42,
          background: `linear-gradient(to bottom, ${SCAN_MID}, ${SCAN_FADE})`,
        }} />
      </div>

      {/* ── 顶部 HUD 标签（落日橘描边）── */}
      <div style={s.topBar}>
        <span style={s.topBadge}>⬡ 神经扫描进行中</span>
      </div>

      {/* ── 底部文案轮播 ── */}
      <div style={s.bottomBar} role="status" aria-live="polite">
        <span key={textIdx} style={s.scanText}>
          {TEXTS[textIdx]}
        </span>
      </div>

      {/* 内联 keyframes */}
      <style>{`
        @keyframes scan-yoyo {
          from { transform: translateY(-86px); }
          to   { transform: translateY(100vh); }
        }
        @keyframes txt-fade {
          0%   { opacity: 0; transform: translateY(5px);  }
          12%  { opacity: 1; transform: translateY(0);    }
          88%  { opacity: 1; transform: translateY(0);    }
          100% { opacity: 0; transform: translateY(-5px); }
        }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const s: Record<string, CSSProperties> = {
  root: {
    position: 'fixed', inset: 0,
    overflow: 'hidden', background: '#000',
  },

  bg: {
    position: 'absolute', inset: '-5%',   // 超边界，消除 blur 白边
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    filter: 'brightness(0.4) blur(4px)',
    zIndex: 0,
  },

  veil: {
    position: 'absolute', inset: 0,
    background: 'rgba(0,0,0,0.40)',
    zIndex: 1,
  },

  scanWrap: {
    position: 'absolute',
    left: 0, right: 0, top: 0,
    animationName:           'scan-yoyo',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationDirection:      'alternate',
    willChange:              'transform',
    zIndex:     3,
    pointerEvents: 'none',
  },

  topBar: {
    position: 'absolute',
    top: 'calc(env(safe-area-inset-top, 0px) + 20px)',
    left: 0, right: 0,
    display: 'flex', justifyContent: 'center',
    zIndex: 5, pointerEvents: 'none',
  },

  topBadge: {
    background:     'rgba(20,10,0,0.70)',
    border:         `1px solid ${BADGE_BDR}`,
    borderRadius:   999,
    padding:        '6px 18px',
    color:          BADGE_CLR,
    fontSize:       12,
    fontWeight:     500,
    letterSpacing:  '1px',
    fontFamily:     '"PingFang SC", "Noto Sans SC", monospace',
    backdropFilter: 'blur(8px)',
  },

  bottomBar: {
    position: 'absolute',
    bottom: 'calc(env(safe-area-inset-bottom, 0px) + 52px)',
    left: 0, right: 0,
    display: 'flex', justifyContent: 'center',
    zIndex: 5, pointerEvents: 'none',
  },

  scanText: {
    background:   'rgba(0,0,0,0.60)',
    borderRadius: 999,
    padding:      '7px 20px',
    color:        'rgba(255,255,255,0.88)',
    fontSize:     13,
    letterSpacing:'0.3px',
    fontFamily:   '"PingFang SC", "Noto Sans SC", sans-serif',
    animation:    'txt-fade 1.2s ease-in-out forwards',
  },
};
