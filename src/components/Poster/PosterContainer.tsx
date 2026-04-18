/**
 * PosterContainer.tsx — 小红书极简海报容器（占位 v0.1）
 *
 * 当前状态：骨架占位，核心布局与美学基准已确立。
 *
 * ── 下一阶段待实现 ──────────────────────────────────────────────────────────
 * 1. 引入 html-to-image（需先执行：npm install html-to-image）
 *    import { toPng } from 'html-to-image';
 *    const dataUrl = await toPng(posterRef.current, { pixelRatio: 2 });
 *
 * 2. 在 posterRef 容器内叠加：
 *    - 宠物照片（imageSrc）
 *    - 独白气泡（MonologueBubble，基于 metadata.bounding_box 定位）
 *    - 品牌信息条（PetMind Logo + 情绪 Pill + 版权文字）
 *
 * 3. 导出按钮触发 toPng() → 触发下载 / navigator.share()
 *
 * ── 小红书审美规格 ──────────────────────────────────────────────────────────
 * - 比例：4:5（1080×1350px），适配小红书 / 朋友圈最佳展示尺寸
 * - 风格：深色极简，黑色边框 + 内容留白，突出宠物主体
 * - 字体：PingFang SC / Noto Sans SC（系统字体，无需加载）
 *
 * 参考：DESIGN_SPEC §4.2
 */
import React, { useRef, CSSProperties } from 'react';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface PosterContainerProps {
  /** 快门截取的 base64 原图 */
  imageSrc: string;

  /**
   * Vision API 元数据（与 Darkroom.tsx 保持相同接口）。
   * 将用于：
   * - bounding_box → 独白气泡定位锚点
   * - emotion      → 情绪 Pill 展示
   * - breed_hint   → 品种标签
   */
  metadata?: Record<string, unknown>;

  /** 点击"保存"后的回调（父组件处理实际导出逻辑）*/
  onSave?: () => void;

  /** 点击"分享"后的回调 */
  onShare?: () => void;

  /** 点击"再拍一张"后的回调 */
  onRetake?: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// PosterContainer
// ─────────────────────────────────────────────────────────────────────────────

export default function PosterContainer({
  imageSrc,
  metadata,
  onSave,
  onShare,
  onRetake,
}: PosterContainerProps) {
  /**
   * posterRef：html-to-image 的截图目标。
   * 接入 toPng(posterRef.current) 即可导出高清海报。
   */
  const posterRef = useRef<HTMLDivElement>(null);

  return (
    <div style={s.screen}>

      {/* ── 海报主体（4:5 比例，黑色极简边框）── */}
      <div style={s.posterWrapper}>
        <div ref={posterRef} style={s.poster}>

          {/* 宠物照片区（上方 80% 高度）*/}
          <div style={s.photoArea}>
            <img
              src={imageSrc}
              alt="宠物灵魂照片"
              style={s.photo}
            />

            {/*
              TODO（Phase 3）：在此处叠加 MonologueBubble
              位置基于 metadata?.bounding_box 计算（参考 DESIGN_SPEC §2.2）

              <MonologueBubble
                text={monologue}
                tailPosition={calcTailPosition(metadata?.bounding_box)}
              />
            */}
          </div>

          {/* 品牌信息条（下方 20% 高度）*/}
          <div style={s.brandBar}>

            {/* 左：品牌标识 */}
            <div style={s.brandLeft}>
              <span style={s.brandName}>PetMind</span>
              <span style={s.brandTagline}>宠物灵魂摄影师</span>
            </div>

            {/*
              TODO（Phase 3）：情绪 Pill
              <EmotionPill emotion={metadata?.emotion} />
            */}
            <div style={s.emotionPillPlaceholder}>
              <span style={s.emotionPillText}>🌀 解读中</span>
            </div>

          </div>

          {/* 版权水印 */}
          <div aria-hidden="true" style={s.watermark}>
            由 PetMind AI 生成 · 照片可能含有宠物心灵感应成分
          </div>

        </div>
      </div>

      {/* ── 底部操作栏 ── */}
      <div style={s.actionBar}>

        {/* 保存按钮 */}
        <button
          onClick={onSave}
          style={s.saveButton}
          aria-label="保存灵魂照片"
        >
          ⬇ 保存灵魂照片
        </button>

        {/* 分享按钮 */}
        <button
          onClick={onShare}
          style={s.shareButton}
          aria-label="分享"
        >
          ↗
        </button>

      </div>

      {/* ── 再拍一张 ── */}
      <button
        onClick={onRetake}
        style={s.retakeButton}
        aria-label="再拍一张"
      >
        ← 再拍一张
      </button>

    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const s: Record<string, CSSProperties> = {
  screen: {
    position:       'fixed',
    inset:          0,
    background:     '#0A0A1A',
    display:        'flex',
    flexDirection:  'column',
    alignItems:     'center',
    justifyContent: 'center',
    overflowY:      'auto',
    padding:        '20px 0',
  },

  // 海报外层（限制最大宽度，居中展示）
  posterWrapper: {
    width:    '90vw',
    maxWidth: 420,
  },

  // 海报主体（4:5 比例）
  poster: {
    width:        '100%',
    aspectRatio:  '4 / 5',
    background:   '#111118',
    borderRadius: 16,
    border:       '1px solid rgba(255,255,255,0.10)',
    boxShadow:    '0 8px 40px rgba(0,0,0,0.60), 0 2px 8px rgba(0,0,0,0.40)',
    overflow:     'hidden',
    display:      'flex',
    flexDirection:'column',
    position:     'relative',
  },

  // 照片区（上方 80%）
  photoArea: {
    flex:     '0 0 80%',
    position: 'relative',
    overflow: 'hidden',
  },

  photo: {
    width:     '100%',
    height:    '100%',
    objectFit: 'cover',
    display:   'block',
  },

  // 品牌信息条（下方 20%）
  brandBar: {
    flex:            '0 0 20%',
    background:      'linear-gradient(135deg, #0A0A1A 0%, #1A1040 100%)',
    display:         'flex',
    alignItems:      'center',
    justifyContent:  'space-between',
    padding:         '0 20px',
    position:        'relative',
  },

  brandLeft: {
    display:       'flex',
    flexDirection: 'column',
    gap:           2,
  },

  brandName: {
    color:       '#FFFFFF',
    fontSize:    16,
    fontWeight:  700,
    letterSpacing: '0.5px',
    fontFamily:  '"PingFang SC", "Noto Sans SC", sans-serif',
  },

  brandTagline: {
    color:       'rgba(255,255,255,0.50)',
    fontSize:    11,
    fontWeight:  400,
    fontFamily:  '"PingFang SC", "Noto Sans SC", sans-serif',
  },

  // 情绪 Pill 占位（Phase 3 替换为真实组件）
  emotionPillPlaceholder: {
    background:   'rgba(94, 74, 227, 0.85)',
    borderRadius: 999,
    padding:      '6px 14px',
  },

  emotionPillText: {
    color:      '#FFFFFF',
    fontSize:   13,
    fontWeight: 500,
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
  },

  // 版权水印
  watermark: {
    position:   'absolute',
    bottom:     6,
    left:       0,
    right:      0,
    textAlign:  'center',
    color:      'rgba(255,255,255,0.22)',
    fontSize:   9,
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
  },

  // 底部操作栏
  actionBar: {
    marginTop:      20,
    display:        'flex',
    gap:            12,
    alignItems:     'center',
    justifyContent: 'center',
    width:          '90vw',
    maxWidth:       420,
  },

  saveButton: {
    flex:           1,
    height:         52,
    background:     '#5E4AE3',
    border:         'none',
    borderRadius:   20,
    color:          '#FFFFFF',
    fontSize:       16,
    fontWeight:     600,
    cursor:         'pointer',
    fontFamily:     '"PingFang SC", "Noto Sans SC", sans-serif',
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,

  shareButton: {
    width:          52,
    height:         52,
    background:     'rgba(255,255,255,0.12)',
    border:         'none',
    borderRadius:   12,
    color:          '#FFFFFF',
    fontSize:       20,
    cursor:         'pointer',
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'center',
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,

  retakeButton: {
    marginTop:    12,
    background:   'transparent',
    border:       'none',
    color:        'rgba(255,255,255,0.50)',
    fontSize:     13,
    cursor:       'pointer',
    padding:      '8px 20px',
    fontFamily:   '"PingFang SC", "Noto Sans SC", sans-serif',
    WebkitTapHighlightColor: 'transparent',
  } as CSSProperties,
};
