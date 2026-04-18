import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { preloadSound, playSound } from '../../lib/audioManager';
import { triggerButtonHaptic } from '../../lib/motionEnhancer';
import { drawPosterToCanvas, downloadPoster, sharePoster } from '../../lib/posterEnhancer';

type CSSProperties = React.CSSProperties;

const ORANGE    = '#FF8C00';
const BUBBLE_BG = 'rgba(255, 255, 255, 0.08)';

interface ResultViewProps {
  imageSrc:    string;
  monologue:   string | null;
  subject_tag: string | null;
  onRetake:    () => void;
}

export default function ResultView({
  imageSrc,
  monologue,
  subject_tag,
  onRetake,
}: ResultViewProps) {

  console.log('[ResultView] 渲染了，monologue:', monologue);

  const posterRef = useRef<HTMLDivElement>(null);

  useEffect(() => { preloadSound('pop', '/pop.wav'); }, []);

  // 打字机效果
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    if (!monologue) return;
    playSound('pop');
    let i = 0;
    setDisplayed('');
    const id = window.setInterval(() => {
      i += 1;
      setDisplayed(monologue.slice(0, i));
      if (i >= monologue.length) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, [monologue]);

  // 导出
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleSave = useCallback(async () => {
    if (!posterRef.current || saving) return;
    triggerButtonHaptic();
    setSaving(true);
    setSaveStatus('idle');
    try {
      const { width, height } = posterRef.current.getBoundingClientRect();
      const dataUrl = await drawPosterToCanvas({
        imageSrc: imageSrc,
        monologue,
        subjectTag: subject_tag,
        width,
        height,
        pixelRatio: 3,
      });
      downloadPoster(dataUrl, `petmind-${Date.now()}`);
      setSaveStatus('success');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (err) {
      console.error('[ResultView] 导出失败：', err);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 5000);
    } finally {
      setSaving(false);
    }
  }, [saving, imageSrc, monologue, subject_tag]);

  const handleShare = useCallback(async () => {
    if (!posterRef.current) return;
    triggerButtonHaptic();
    try {
      const { width, height } = posterRef.current.getBoundingClientRect();
      const dataUrl = await drawPosterToCanvas({
        imageSrc: imageSrc,
        monologue,
        subjectTag: subject_tag,
        width,
        height,
        pixelRatio: 3,
      });
      await sharePoster(dataUrl, 'PetMind · 宠物灵魂摄影师');
    } catch (err) {
      console.error('[ResultView] 分享失败：', err);
    }
  }, [imageSrc, monologue, subject_tag]);

  const handleRetake = useCallback(() => {
    triggerButtonHaptic();
    onRetake();
  }, [onRetake]);

  return (
    <div style={s.root}>

      {/* 海报区 */}
      <div ref={posterRef} style={s.posterArea}>

        <img
          src={imageSrc}
          alt=""
          crossOrigin="anonymous"
          style={{
            ...s.photo,
            filter: monologue !== null ? 'brightness(1)' : 'brightness(0.72)',
            transition: 'filter 800ms ease',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            ...s.veil,
            ...(monologue !== null ? s.veilRevealed : {}),
            transition: 'background 800ms ease',
          }}
        />
        <div aria-hidden="true" style={s.frame} />

        {/* 气泡区域 - 无条件渲染 */}
        <div style={s.bubbleContainer}>
          {monologue === null ? (
            <div style={s.loadingRow}>
              <span style={{ ...s.dot, animationDelay: '0ms'   }}>🐾</span>
              <span style={{ ...s.dot, animationDelay: '180ms' }}>🐾</span>
              <span style={{ ...s.dot, animationDelay: '360ms' }}>🐾</span>
            </div>
          ) : (
            <div style={s.bubble}>
              <p style={s.bubbleText}>{displayed || '\u00A0'}</p>
            </div>
          )}

          {subject_tag && (
            <div style={s.tagWrap}>
              <span style={s.tag}>{subject_tag}</span>
            </div>
          )}
        </div>

        {/* 水印 */}
        <div aria-hidden="true" style={s.watermark}>
          PetMind <span style={{ fontSize: 18, letterSpacing: 0 }}>🐾</span>
        </div>

      </div>

      {/* 底部按钮 */}
      <div style={s.bottomZone}>
        <div style={s.actionBar}>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{ 
              ...s.saveBtn, 
              opacity: saving ? 0.65 : 1,
              position: 'relative',
              overflow: 'hidden',
              animation: saveStatus === 'success' ? 'pulse-success 2s ease-in-out' :
                        saveStatus === 'error' ? 'pulse-error 2s ease-in-out' : 'none'
            }}
          >
            {saveStatus === 'success' ? '✓ 已保存' : 
             saveStatus === 'error' ? '保存失败，请重试' :
             saving ? '生成中...' : '⬇  保存'}
            {saving && (
              <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)',
                animation: 'shimmer 1.5s infinite'
              }} />
            )}
          </button>
          <button onClick={handleShare} style={s.shareBtn}>↗</button>
        </div>
        <button onClick={handleRetake} style={s.retakeBtn}>← 再拍一张</button>
      </div>

      <style>{`
        @keyframes dot-bounce {
          0%, 70%, 100% { transform: translateY(0);    opacity: 0.28; }
          35%            { transform: translateY(-9px); opacity: 1;    }
        }
        @keyframes fade-in-out {
          0% { opacity: 0; transform: translateY(10px); }
          15% { opacity: 1; transform: translateY(0); }
          85% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-10px); }
        }
        @keyframes pulse-success {
          0% { box-shadow: 0 4px 20px rgba(255,140,0,0.45); }
          50% { box-shadow: 0 4px 30px rgba(76, 175, 80, 0.6); }
          100% { box-shadow: 0 4px 20px rgba(255,140,0,0.45); }
        }
        @keyframes pulse-error {
          0% { box-shadow: 0 4px 20px rgba(255,140,0,0.45); }
          50% { box-shadow: 0 4px 30px rgba(244, 67, 54, 0.6); }
          100% { box-shadow: 0 4px 20px rgba(255,140,0,0.45); }
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
}

const s: Record<string, CSSProperties> = {

  root: {
    position: 'fixed', inset: 0,
    background: '#0A0A1A',
    display: 'flex', flexDirection: 'column',
    overflow: 'hidden',
  },

  posterArea: {
    position: 'relative',
    flex: 1,
    background: '#000',
    overflow: 'hidden',
  },

  photo: {
    position: 'absolute', inset: 0,
    width: '100%', height: '100%',
    objectFit: 'cover',
    display: 'block',
  },

  // AI 返回前：深暗幕（制造悬疑感）
  veil: {
    position: 'absolute', inset: 0,
    background: 'linear-gradient(to bottom, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.48) 72%, rgba(0,0,0,0.68) 100%)',
    zIndex: 1,
  },

  // 气泡出来后：只在底部保留轻微渐变让文字可读
  veilRevealed: {
    background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.08) 55%, rgba(0,0,0,0.42) 100%)',
  },

  frame: {
    position: 'absolute', inset: 14,
    border: '1px solid rgba(255,255,255,0.13)',
    borderRadius: 4,
    zIndex: 2,
    pointerEvents: 'none',
    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.38)',
  },

  // 气泡容器：固定宽度，始终存在
  bubbleContainer: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    marginLeft: 'auto',
    marginRight: 'auto',
    width: '88%',
    maxWidth: 380,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 10,
  } as CSSProperties,

  bubble: {
    width: '100%',
    background: BUBBLE_BG,
    backdropFilter: 'saturate(1.6) brightness(1.08)',
    WebkitBackdropFilter: 'saturate(1.6) brightness(1.08)',
    borderRadius: 16,
    padding: '14px 18px',
    boxSizing: 'border-box' as const,
    border: '1px solid rgba(255,255,255,0.22)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.18), inset 0 1.5px 0 rgba(255,255,255,0.45), inset 0 3px 10px rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.12)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  } as CSSProperties,

  bubbleText: {
    margin: 0,
    width: '100%',
    color: '#FFFFFF',
    fontSize: '1.05rem',
    fontWeight: 600,
    letterSpacing: '0.5px',
    lineHeight: 1.5,
    textAlign: 'center' as const,
    fontFamily: '"ZCOOL KuaiLe", "PingFang SC", "Noto Sans SC", sans-serif',
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-word' as const,
    overflowWrap: 'break-word' as const,
    textShadow: '0 1px 6px rgba(0,0,0,0.55)',
  },

  tagWrap: {
    display: 'flex',
    justifyContent: 'center',
    width: '100%',
  } as CSSProperties,

  tag: {
    display: 'inline-block',
    background: 'rgba(14, 7, 2, 0.84)',
    border: '1px solid rgba(255,140,0,0.36)',
    borderRadius: 6,
    padding: '4px 10px',
    color: ORANGE,
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: '1.8px',
    textTransform: 'uppercase' as const,
    fontFamily: '"PingFang SC", "Noto Sans SC", monospace',
    backdropFilter: 'blur(8px)',
  },

  watermark: {
    position: 'absolute',
    bottom: 20,
    left: 0, right: 0,
    textAlign: 'center' as const,
    color: 'rgba(255,255,255,0.38)',
    fontSize: 11,
    letterSpacing: '2.5px',
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
    zIndex: 3,
    pointerEvents: 'none',
  },

  loadingRow: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    padding: '20px 0',
  },

  dot: {
    fontSize: 28,
    lineHeight: 1,
    animation: 'dot-bounce 1.4s ease-in-out infinite',
  },

  bottomZone: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '16px 24px',
    paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' as CSSProperties['paddingBottom'],
    background: 'linear-gradient(to top, rgba(10,10,26,0.96) 0%, rgba(10,10,26,0.82) 100%)',
  },

  actionBar: {
    width: '100%', maxWidth: 380,
    display: 'flex', gap: 12, alignItems: 'center',
  },

  saveBtn: {
    flex: 1,
    height: 52,
    background: `linear-gradient(135deg, #FF9A00 0%, ${ORANGE} 55%, #E07000 100%)`,
    border: 'none',
    borderRadius: 26,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 700,
    letterSpacing: '3px',
    cursor: 'pointer',
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
    boxShadow: '0 4px 20px rgba(255,140,0,0.45)',
    WebkitTapHighlightColor: 'transparent',
    transition: 'opacity 150ms ease',
  } as CSSProperties,

  shareBtn: {
    width: 52, height: 52,
    background: 'rgba(255,255,255,0.10)',
    border: '1px solid rgba(255,140,0,0.38)',
    borderRadius: 16,
    color: '#FFFFFF',
    fontSize: 20,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,

  retakeBtn: {
    marginTop: 10,
    background: 'transparent',
    border: 'none',
    color: 'rgba(255,255,255,0.42)',
    fontSize: 13,
    cursor: 'pointer',
    padding: '8px 24px',
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,
};
