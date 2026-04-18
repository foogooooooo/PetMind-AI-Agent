/**
 * OnboardingOverlay.tsx — PetMind 首次启动叙事引导页
 *
 * 4-Beat 动画编排：
 *   Beat 0 → 小狗弹性弹出（spring）
 *   Beat 1 → 小狗"惊吓"→ 钻入树洞
 *   Beat 2 → 小狗在洞口犹豫探头
 *   Beat 3 → 小狗大胆探出头，定格凝视用户
 *   CTA    → 显示「拍拍你的宠物」按钮
 *   Complete → SVG 缩小至左上角定格为 Logo，橙色背景淡出，相机启动
 *
 * SVG 遮罩原理：
 *   树干用 evenodd 复合路径绘制，洞口区域真正透明（而非叠色），
 *   狗在洞背后时透洞可见，探出头时眼睛突出树干顶边缘。
 *
 * 权限隔离：onComplete() 调用前严禁挂载 Camera 组件。
 * 缓存机制：localStorage 'petmind_onboarded' = 'true'
 * 兼容性：position:fixed + vw/vh，桌面 + 手机均正常。
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useAnimation } from 'framer-motion';

// ── Types ────────────────────────────────────────────────────────────────────
type Beat  = 0 | 1 | 2 | 3;
type Phase = 'animating' | 'cta' | 'complete' | 'logo-only';

interface Props {
  onComplete: () => void;
}

// ── Constants ────────────────────────────────────────────────────────────────
const EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];
const BEAT_MS = 900;

const SVG_W = 240;
const SVG_H = 340;
const DOG_CX = 120;

// ── Geometry ─────────────────────────────────────────────────────────────────
// 洞口开在树干顶部，狗才能真正"探出头"
const TRUNK_X = 88;
const TRUNK_Y = 168;
const TRUNK_W = 64;
const TRUNK_H = 172;

// 洞口中心在树干顶边 20px 处，ry=28 使洞口向上延伸至树干顶边上方
const HOLE_CX = DOG_CX;   // 120
const HOLE_CY = 188;       // 洞口中心（树干 y=168，洞顶在 y=160）
const HOLE_RX = 30;
const HOLE_RY = 28;        // 洞顶 y = 188-28 = 160，高于树干顶

// ── Dog Y 位置（SVG translateY）────────────────────────────────────────────
// 数学验证：眼睛在 (DOG_CX±10, dogY-8)，通过洞椭圆需满足:
//   (10/30)² + ((dogY-8-188)/28)² ≤ 1  →  dogY ≤ 219
//
// DOG_Y_HOLD=165: 眼睛在 y=157，树干从 y=168 开始 → 眼睛在树干顶部以上 ✓
// DOG_Y_PEEK=195: 眼睛在 y=187，在洞椭圆内 (0.111+0.001=0.112 <1) ✓
// DOG_Y_HOLE=228: 眼睛在 y=220=洞底，洞底以下不可见 → 狗几乎完全隐藏 ✓
const DOG_Y_INITIAL = 112;  // Beat 0: 树干上方，完全可见
const DOG_Y_HOLE    = 228;  // Beat 1 末: 钻入洞，只露额头
const DOG_Y_PEEK    = 195;  // Beat 2 探头高点: 眼睛在洞口可见
const DOG_Y_HOLD    = 165;  // Beat 3 定格: 头探出树干顶边，眼睛完全可见

// ── Trunk path helper ─────────────────────────────────────────────────────────
// evenodd 复合路径 = 矩形(树干) + 椭圆(洞口)，洞口区域真正透明
const TRUNK_PATH =
  `M ${TRUNK_X} ${TRUNK_Y} L ${TRUNK_X + TRUNK_W} ${TRUNK_Y} ` +
  `L ${TRUNK_X + TRUNK_W} ${TRUNK_Y + TRUNK_H} L ${TRUNK_X} ${TRUNK_Y + TRUNK_H} Z ` +
  `M ${HOLE_CX - HOLE_RX} ${HOLE_CY} ` +
  `a ${HOLE_RX} ${HOLE_RY} 0 1 0 ${HOLE_RX * 2} 0 ` +
  `a ${HOLE_RX} ${HOLE_RY} 0 1 0 ${-HOLE_RX * 2} 0`;

// ── Main Component ───────────────────────────────────────────────────────────
export default function OnboardingOverlay({ onComplete }: Props) {
  const [beat,  setBeat ] = useState<Beat>(0);
  const [phase, setPhase] = useState<Phase>('animating');
  const dogCtrl = useAnimation();

  // ── Beat auto-advance ────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'animating') return;
    const t1 = setTimeout(() => setBeat(1), BEAT_MS);
    const t2 = setTimeout(() => setBeat(2), BEAT_MS * 2);
    const t3 = setTimeout(() => setBeat(3), BEAT_MS * 3);
    const t4 = setTimeout(() => setPhase('cta'), BEAT_MS * 4);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, [phase]);

  // ── Dog animation state machine ──────────────────────────────────────────
  useEffect(() => {
    const run = async () => {
      if (beat === 0) {
        // Spring pop-in from below
        dogCtrl.start({
          y: DOG_Y_INITIAL, x: 0, scale: 1, opacity: 1,
          transition: { type: 'spring', damping: 7, stiffness: 260, mass: 0.85 },
        });

      } else if (beat === 1) {
        // 1a: Startled — jolt up
        await dogCtrl.start({
          y: DOG_Y_INITIAL - 12, scale: 1.2,
          transition: { duration: 0.12, ease: EASE },
        });
        // 1b: Squish sideways
        await dogCtrl.start({
          y: DOG_Y_INITIAL + 3, scale: 0.9, x: 8,
          transition: { duration: 0.09, ease: EASE },
        });
        // 1c: Dive into hole
        await dogCtrl.start({
          y: DOG_Y_HOLE, x: 0, scale: 0.88,
          transition: { duration: 0.40, ease: EASE },
        });

      } else if (beat === 2) {
        // Tentative peek loop: bob between hidden and slight peek
        dogCtrl.start({
          y: [DOG_Y_HOLE, DOG_Y_PEEK, DOG_Y_HOLE],
          transition: {
            duration: 1.3, ease: EASE,
            repeat: Infinity, repeatType: 'loop',
            times: [0, 0.3, 1],
          },
        });

      } else {
        // Beat 3: bold peek — head pops out above trunk, freezes staring at user
        dogCtrl.stop();
        await dogCtrl.start({
          y: DOG_Y_HOLD, scale: 1,
          transition: { type: 'spring', damping: 8, stiffness: 220 },
        });
        // Frozen here until CTA appears
      }
    };
    run();
  }, [beat, dogCtrl]);

  // ── Skip ────────────────────────────────────────────────────────────────
  const handleSkip = useCallback(() => {
    setPhase('cta');
    dogCtrl.stop();
    dogCtrl.start({
      y: DOG_Y_HOLD, scale: 1,
      transition: { duration: 0.3, ease: EASE },
    });
  }, [dogCtrl]);

  // ── Start button ─────────────────────────────────────────────────────────
  const handleStart = useCallback(() => {
    dogCtrl.stop();
    setPhase('complete');
    setTimeout(() => {
      localStorage.setItem('petmind_onboarded', 'true');
      onComplete();
      setPhase('logo-only');
    }, 580);
  }, [onComplete, dogCtrl]);

  const isDimming  = phase === 'complete' || phase === 'logo-only';
  const isLogoOnly = phase === 'logo-only';
  const showDots   = phase === 'animating' && beat < 3;
  const dotActive  = Math.min(beat, 2) as 0 | 1 | 2;

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div
      className="full-screen"
      style={{
        zIndex: 300,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: isLogoOnly ? 'none' : 'auto',
      }}
    >
      {/* Orange background — fades out on complete */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isDimming ? 0 : 1 }}
        transition={{ duration: isDimming ? 0.5 : 0.38, ease: EASE }}
        style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(160deg, #FF8C00 0%, #FF6335 55%, #FF4500 100%)',
        }}
      />

      {/* Centered content */}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

        {/* SVG scene — shrinks to corner logo on complete */}
        <motion.div
          animate={
            isDimming
              ? { x: 'calc(-50vw + 55px)', y: 'calc(-50vh + 81px)', scale: 0.36 }
              : { x: 0, y: 0, scale: 1 }
          }
          transition={{ duration: 0.5, ease: EASE }}
        >
          <svg
            width={SVG_W} height={SVG_H}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            style={{ overflow: 'visible' }}
            aria-hidden="true"
          >
            <defs>
              {/*
               * 遮罩：白色=狗可见，黑色=被树干遮挡
               * 狗在两种情况下可见：(a) 树干顶部以上，(b) 透过洞椭圆
               */}
              <mask id="petmind-dog-mask">
                <rect width={SVG_W} height={SVG_H} fill="white" />
                <rect x={TRUNK_X} y={TRUNK_Y} width={TRUNK_W} height={TRUNK_H} fill="black" />
                <ellipse cx={HOLE_CX} cy={HOLE_CY} rx={HOLE_RX} ry={HOLE_RY} fill="white" />
              </mask>

              {/* 暖橙色投影 */}
              <filter id="petmind-dog-shadow" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#7B2800" floodOpacity="0.4" />
              </filter>
            </defs>

            {/* ── Layer 1: 树洞内部暗背景（透过树干洞口可见） ── */}
            <ellipse
              cx={HOLE_CX} cy={HOLE_CY}
              rx={HOLE_RX + 2} ry={HOLE_RY + 2}
              fill="#1A0800"
            />
            {/* 洞内深度层 */}
            <ellipse cx={HOLE_CX} cy={HOLE_CY + 3} rx={HOLE_RX - 4} ry={HOLE_RY - 4} fill="#0D0400" />

            {/* ── Layer 2: 狗（遮罩控制可见区域） ── */}
            <g mask="url(#petmind-dog-mask)" filter="url(#petmind-dog-shadow)">
              <motion.g
                animate={dogCtrl}
                initial={{ y: DOG_Y_INITIAL, x: 0, scale: 1, opacity: 0 }}
              >
                <DogSVG cx={DOG_CX} />
              </motion.g>
            </g>

            {/* ── Layer 3: 树干（evenodd 复合路径，洞口真正透明） ── */}
            <path d={TRUNK_PATH} fill="#7B2E00" fillRule="evenodd" />

            {/* 树干左侧阴影条 */}
            <rect
              x={TRUNK_X} y={TRUNK_Y}
              width={15} height={TRUNK_H}
              rx={5}
              fill="rgba(0,0,0,0.18)"
              style={{ pointerEvents: 'none' }}
            />

            {/* 树皮纹理（暖阴影） */}
            {([22, 50, 80, 110] as const).map((dy, i) => (
              <path
                key={i}
                d={`M${TRUNK_X + 5} ${TRUNK_Y + dy} Q${HOLE_CX} ${TRUNK_Y + dy + 5} ${TRUNK_X + TRUNK_W - 5} ${TRUNK_Y + dy}`}
                stroke="rgba(80,20,0,0.25)"
                strokeWidth={1.5}
                fill="none"
              />
            ))}

            {/* ── Layer 4: 洞口边缘高光（暖琥珀色） ── */}
            <ellipse
              cx={HOLE_CX}
              cy={HOLE_CY - HOLE_RY + 5}
              rx={HOLE_RX - 8} ry={4}
              fill="rgba(255,180,80,0.20)"
            />
          </svg>
        </motion.div>

        {/* Progress dots (beats 0-2, beat 3 时隐藏增加定格戏剧感) */}
        <AnimatePresence>
          {showDots && (
            <motion.div
              key="dots"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{ display: 'flex', gap: 8, marginTop: 28 }}
            >
              {([0, 1, 2] as const).map(i => (
                <motion.div
                  key={i}
                  animate={{
                    width: i === dotActive ? 20 : 6,
                    backgroundColor: i === dotActive ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.35)',
                  }}
                  transition={{ duration: 0.3, ease: EASE }}
                  style={{ height: 6, borderRadius: 3 }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* CTA */}
        <AnimatePresence>
          {phase === 'cta' && (
            <motion.div
              key="cta"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.38, ease: EASE }}
              style={{ marginTop: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
            >
              <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 16, margin: 0, fontWeight: 500, letterSpacing: '0.2px' }}>
                它在悄悄等你...
              </p>
              <motion.button
                onClick={handleStart}
                whileTap={{ scale: 0.95 }}
                style={{
                  background: 'white',
                  color: '#C85000',
                  border: 'none',
                  borderRadius: 'var(--radius-xl)',
                  padding: '16px 44px',
                  fontSize: 18,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  letterSpacing: '-0.2px',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.22)',
                }}
              >
                拍拍你的宠物 ✨
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Skip button */}
      <AnimatePresence>
        {phase === 'animating' && (
          <motion.button
            key="skip"
            onClick={handleSkip}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.5, duration: 0.28, ease: EASE }}
            style={{
              position: 'absolute',
              top: 'calc(env(safe-area-inset-top, 0px) + 16px)',
              right: 20,
              zIndex: 2,
              background: 'rgba(255,255,255,0.22)',
              border: 'none',
              borderRadius: 'var(--radius-pill)',
              padding: '7px 18px',
              color: 'rgba(255,255,255,0.92)',
              cursor: 'pointer',
              fontSize: 14,
              fontFamily: 'inherit',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            跳过
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Dog SVG ───────────────────────────────────────────────────────────────────
// 所有路径以 (cx, 0) 为中心绘制，motion.g 的 translateY 控制上下位移。
// 颜色：暖橙奶油色系，与落日橘背景同色调。
function DogSVG({ cx }: { cx: number }) {
  return (
    <>
      {/* 左耳 */}
      <ellipse cx={cx - 21} cy={-15} rx={13} ry={19} fill="#D56020"
        transform={`rotate(-18 ${cx - 21} -15)`} />
      {/* 右耳 */}
      <ellipse cx={cx + 21} cy={-15} rx={13} ry={19} fill="#D56020"
        transform={`rotate(18 ${cx + 21} -15)`} />
      {/* 头 */}
      <circle cx={cx} cy={0} r={27} fill="#FFCF88" />
      {/* 吻部 */}
      <ellipse cx={cx} cy={9} rx={17} ry={13} fill="#FFE4B5" />
      {/* 眼白 */}
      <circle cx={cx - 10} cy={-8} r={7.5} fill="white" />
      <circle cx={cx + 10} cy={-8} r={7.5} fill="white" />
      {/* 瞳孔 */}
      <circle cx={cx - 10} cy={-8} r={4.5} fill="#180A02" />
      <circle cx={cx + 10} cy={-8} r={4.5} fill="#180A02" />
      {/* 高光（两个/眼，玻璃感） */}
      <circle cx={cx - 8}  cy={-11} r={2}   fill="white" />
      <circle cx={cx - 13} cy={-7}  r={1}   fill="rgba(255,255,255,0.6)" />
      <circle cx={cx + 12} cy={-11} r={2}   fill="white" />
      <circle cx={cx + 7}  cy={-7}  r={1}   fill="rgba(255,255,255,0.6)" />
      {/* 鼻子 */}
      <ellipse cx={cx} cy={4} rx={5.5} ry={4} fill="#2C1204" />
      <ellipse cx={cx - 1} cy={2.5} rx={2} ry={1.2} fill="rgba(255,255,255,0.3)" />
      {/* 贱萌舌头 */}
      <ellipse cx={cx + 4} cy={16} rx={7} ry={6} fill="#FF7A9A" />
      <line x1={cx + 4} y1={11} x2={cx + 4} y2={16}
        stroke="#E85A88" strokeWidth={1.8} strokeLinecap="round" />
    </>
  );
}
