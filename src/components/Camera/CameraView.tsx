/**
 * CameraView.tsx — 相机取景组件 v4.0
 *
 * 音效架构升级（v3.0 → v4.0）：
 *   使用全局 audioManager 单例（src/lib/audioManager.ts）。
 *   handleShutter 内调用 unlockAudio()，将整个 App 的 AudioContext
 *   解锁为 running 状态，使 ResultView 的 pop.wav 无需额外用户手势即可播放。
 *
 * 色彩：落日橘 #FF8C00（不变）
 */
import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  CSSProperties,
} from 'react';
import { unlockAudio, preloadSound, playSound } from '../../lib/audioManager';

// ─────────────────────────────────────────────────────────────────────────────
// Design tokens — 落日橘
// ─────────────────────────────────────────────────────────────────────────────

const ORANGE      = '#FF8C00';
const ORANGE_DIM  = 'rgba(255, 140, 0, 0.50)';
const ORANGE_GLOW = '0 0 8px rgba(255,140,0,0.70), 0 0 22px rgba(255,140,0,0.38)';
const CAMERA_BG   = '#0A0A1A';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface CameraViewProps {
  onCapture: (base64: string) => void;
}

type PermissionStatus = 'requesting' | 'granted' | 'denied';
type CornerPos = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

// ─────────────────────────────────────────────────────────────────────────────
// L-型角标
// ─────────────────────────────────────────────────────────────────────────────

function Corner({ position }: { position: CornerPos }) {
  const ARM = 32;
  const W   = 2.5;
  const R   = 2;

  const isTop  = position.startsWith('top');
  const isLeft = position.endsWith('left');

  const arm = (horizontal: boolean): CSSProperties => ({
    position:   'absolute',
    background: ORANGE,
    boxShadow:  ORANGE_GLOW,
    borderRadius: horizontal
      ? (isLeft ? `${R}px 0 0 ${R}px` : `0 ${R}px ${R}px 0`)
      : (isTop  ? `${R}px ${R}px 0 0` : `0 0 ${R}px ${R}px`),
    ...(horizontal
      ? { width: ARM, height: W,
          [isTop  ? 'top'  : 'bottom']: 0,
          [isLeft ? 'left' : 'right' ]: 0 }
      : { width: W,   height: ARM,
          [isTop  ? 'top'  : 'bottom']: 0,
          [isLeft ? 'left' : 'right' ]: 0 }),
  });

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        width:    ARM,
        height:   ARM,
        [isTop  ? 'top'  : 'bottom']: -W / 2,
        [isLeft ? 'left' : 'right' ]: -W / 2,
      }}
    >
      <div style={arm(true)}  />
      <div style={arm(false)} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CameraView
// ─────────────────────────────────────────────────────────────────────────────

export default function CameraView({ onCapture }: CameraViewProps) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [permission, setPermission] = useState<PermissionStatus>('requesting');
  const [isPressed,  setIsPressed ] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  // ── 预加载两个音效（不需要用户手势，仅解码）────────────────────────────────
  useEffect(() => {
    preloadSound('shutter', '/shutter.wav');
    preloadSound('pop',     '/pop.wav');      // 提前解码，ResultView 直接复用
  }, []);

  // ── 摄像头初始化（依赖 facingMode，切换摄像头时自动重启）──────────────────
  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    };

    const start = async () => {
      stopStream();
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width:     { min: 1280, ideal: 1920 },
            height:    { min: 720,  ideal: 1080 },
            frameRate: { min: 24,   ideal: 30   },
          },
          audio: false,
        });
        if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setPermission('granted');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof Error && err.name === 'NotAllowedError') { setPermission('denied'); return; }
        try {
          const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
          streamRef.current = s;
          if (videoRef.current) videoRef.current.srcObject = s;
          setPermission('granted');
        } catch { setPermission('denied'); }
      }
    };

    start();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facingMode]);

  // ── 切换前后摄像头 ────────────────────────────────────────────────────────
  const handleFlipCamera = useCallback(() => {
    setFacingMode(m => m === 'environment' ? 'user' : 'environment');
  }, []);

  // ── 截帧（前置摄像头时水平镜像，保持与预览一致）──────────────────────────
  const captureFrame = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0);
    onCapture(canvas.toDataURL('image/png'));
  }, [onCapture, facingMode]);

  // ── 快门：解锁 AudioContext → 播放快门声 → 截帧 ────────────────────────
  //   unlockAudio() 在用户手势 callstack 内，将全局 AudioContext 解锁为 running。
  //   ResultView 的 pop.wav 之后无需用户手势即可播放。
  const handleShutter = useCallback(() => {
    if (isPressed) return;
    setIsPressed(true);

    // 解锁全局 AudioContext（异步，但 resume() 的解锁效果立即生效）
    unlockAudio().then(() => playSound('shutter'));

    captureFrame();
    setTimeout(() => setIsPressed(false), 150);
  }, [isPressed, captureFrame]);

  // ── 权限拒绝界面 ─────────────────────────────────────────────────────────
  if (permission === 'denied') {
    return (
      <div style={s.container}>
        <div style={s.permScreen}>
          <span style={{ fontSize: 52 }}>📷</span>
          <p style={s.permTitle}>需要相机权限...</p>
          <p style={s.permBody}>请在浏览器设置中允许访问摄像头</p>
        </div>
      </div>
    );
  }

  // ── 主界面 ───────────────────────────────────────────────────────────────
  return (
    <div style={s.container}>

      <video
        ref={videoRef}
        autoPlay playsInline muted
        aria-hidden="true"
        style={{
          ...s.video,
          transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
        }}
      />
      <canvas ref={canvasRef} style={{ display: 'none' }} aria-hidden="true" />

      <div style={s.overlay}>

        {/* 取景框（90vw × 65vh，仅 L-角标）*/}
        <div style={s.vfArea}>
          <div style={s.vf}>
            <Corner position="top-left"     />
            <Corner position="top-right"    />
            <Corner position="bottom-left"  />
            <Corner position="bottom-right" />
            <div aria-hidden="true" style={s.crossH} />
            <div aria-hidden="true" style={s.crossV} />
          </div>
        </div>

        {/* 快门栏 */}
<div style={s.bottomBar}>

  {/* 上传按钮 */}
  <label style={s.uploadBtn}>
    📁
    <input
      type="file"
      accept="image/*"
      style={{ display: 'none' }}
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          unlockAudio().then(() => playSound('shutter'));
          onCapture(reader.result as string);
        };
        reader.readAsDataURL(file);
      }}
    />
  </label>

  {/* 快门按钮 */}
  <button
    aria-label="拍照"
    onClick={handleShutter}
    style={{
      ...s.shutterOuter,
      transform:  isPressed ? 'scale(0.93)' : 'scale(1)',
      transition: 'transform 80ms ease',
    }}
  >
    <div style={s.shutterInner} />
  </button>

  {/* 翻转摄像头按钮 */}
  <button
    aria-label="切换摄像头"
    onClick={handleFlipCamera}
    style={s.flipBtn}
  >
    🔄
  </button>

</div>

      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const s: Record<string, CSSProperties> = {
  container: {
    position: 'fixed', inset: 0,
    background: CAMERA_BG, overflow: 'hidden',
  },
  video: {
    position: 'absolute', inset: 0,
    width: '100%', height: '100%', objectFit: 'cover',
  },
  overlay: {
    position: 'absolute', inset: 0,
    display: 'flex', flexDirection: 'column', alignItems: 'center',
  },
  vfArea: {
    flex: 1,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: '100%', paddingTop: '5vh',
  },
  vf: {
    position: 'relative',
    width: '90vw', height: '65vh',
    background: 'rgba(255,140,0,0.015)',
  },
  crossH: {
    position: 'absolute', top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 28, height: 1,
    background: ORANGE_DIM, borderRadius: 1,
  },
  crossV: {
    position: 'absolute', top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 1, height: 28,
    background: ORANGE_DIM, borderRadius: 1,
  },
  bottomBar: {
    width: '100%',
    display: 'flex', alignItems: 'center', justifyContent: 'space-evenly',
    paddingTop: 20,
    paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)' as CSSProperties['paddingBottom'],
    background: 'linear-gradient(to top, rgba(10,10,26,0.75) 0%, transparent 100%)',
  },
  shutterOuter: {
    width: 80, height: 80,
    borderRadius: '50%',
    border: `2px solid ${ORANGE}`,
    boxShadow: ORANGE_GLOW,
    background: 'transparent',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer', flexShrink: 0,
    willChange: 'transform',
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,
  shutterInner: {
    width: 60, height: 60,
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.95)',
  },
  permScreen: {
    height: '100%',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    gap: 14, padding: '0 40px', textAlign: 'center',
  },
  permTitle: { margin: 0, color: '#FFFFFF', fontSize: 20, fontWeight: 600 },
  permBody:  { margin: 0, color: 'rgba(255,255,255,0.55)', fontSize: 14, lineHeight: 1.6 },
  uploadBtn: {
    width: 48, height: 48,
    borderRadius: '50%',
    border: `1px solid ${ORANGE_DIM}`,
    background: 'rgba(255,140,0,0.10)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer',
    fontSize: 20,
  } as CSSProperties,
  flipBtn: {
    width: 48, height: 48,
    borderRadius: '50%',
    border: `1px solid ${ORANGE_DIM}`,
    background: 'rgba(255,140,0,0.10)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer',
    fontSize: 20,
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,
};

