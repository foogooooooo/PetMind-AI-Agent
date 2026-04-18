/**
 * posterEnhancer.ts — 海报导出增强工具
 * 
 * 商业化品质优化：增强html-to-image导出功能
 * 1. 添加当前时间戳
 * 2. 添加地理位置标签（可选）
 * 3. 添加PetMind专属视觉水印
 * 4. 提高社交辨识度
 */

import { toPng, toJpeg, toBlob, toPixelData, toSvg } from 'html-to-image';
import { triggerSuccessHaptic } from './motionEnhancer';

export interface PosterOptions {
  /** 元素引用 */
  element: HTMLElement;
  /** 像素比例，默认2（视网膜屏优化） */
  pixelRatio?: number;
  /** 背景颜色，默认透明 */
  backgroundColor?: string;
  /** 是否包含时间戳 */
  includeTimestamp?: boolean;
  /** 是否包含地理位置 */
  includeLocation?: boolean;
  /** 自定义水印文本 */
  customWatermark?: string;
  /** 导出格式，默认png */
  format?: 'png' | 'jpeg' | 'svg';
  /** JPEG质量（0-1），默认0.95 */
  quality?: number;
}

export interface LocationData {
  latitude?: number;
  longitude?: number;
  city?: string;
  country?: string;
  timestamp: number;
}

/**
 * 获取地理位置信息（用户授权后）
 */
export async function getLocationData(): Promise<LocationData | null> {
  if (!navigator.geolocation) {
    console.warn('[PosterEnhancer] 浏览器不支持地理位置API');
    return null;
  }

  try {
    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
      });
    });

    // 这里可以调用逆地理编码API获取城市信息
    // 为简化实现，我们只返回坐标
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      timestamp: position.timestamp
    };
  } catch (error) {
    console.warn('[PosterEnhancer] 获取地理位置失败:', error);
    return null;
  }
}

/**
 * 格式化时间戳为可读字符串
 */
export function formatTimestamp(timestamp: number = Date.now()): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  
  return `${year}.${month}.${day} ${hours}:${minutes}`;
}

/**
 * 格式化地理位置信息
 */
export function formatLocation(location: LocationData): string {
  if (location.city && location.country) {
    return `${location.city}, ${location.country}`;
  }
  
  if (location.latitude && location.longitude) {
    // 简化坐标显示
    const lat = location.latitude.toFixed(4);
    const lng = location.longitude.toFixed(4);
    return `📍 ${lat}, ${lng}`;
  }
  
  return '📍 未知位置';
}

/**
 * 创建增强海报元素
 */
export function createEnhancedPoster(
  originalElement: HTMLElement,
  options: {
    timestamp?: string;
    location?: string;
    watermark?: string;
  } = {}
): HTMLElement {
  // 克隆原始元素
  const clone = originalElement.cloneNode(true) as HTMLElement;
  
  // 移除可能干扰的交互元素
  const interactiveSelectors = [
    'button',
    'a',
    '[onclick]',
    '[role="button"]',
    'input',
    'select',
    'textarea'
  ];
  
  interactiveSelectors.forEach(selector => {
    clone.querySelectorAll(selector).forEach(el => {
      el.setAttribute('aria-hidden', 'true');
      (el as HTMLElement).style.opacity = '0.5';
      (el as HTMLElement).style.pointerEvents = 'none';
    });
  });

  // 创建增强容器
  const container = document.createElement('div');
  container.style.position = 'relative';
  container.style.width = '100%';
  container.style.height = '100%';
  
  // 添加克隆的元素
  container.appendChild(clone);

  // 创建信息层
  const infoLayer = document.createElement('div');
  infoLayer.style.position = 'absolute';
  infoLayer.style.bottom = '0';
  infoLayer.style.left = '0';
  infoLayer.style.right = '0';
  infoLayer.style.padding = '20px';
  infoLayer.style.background = 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 100%)';
  infoLayer.style.color = 'white';
  infoLayer.style.fontFamily = '"PingFang SC", "Noto Sans SC", sans-serif';
  infoLayer.style.fontSize = '12px';
  infoLayer.style.display = 'flex';
  infoLayer.style.justifyContent = 'space-between';
  infoLayer.style.alignItems = 'flex-end';
  infoLayer.style.zIndex = '1000';

  // 左侧信息（时间戳 + 位置）
  const leftInfo = document.createElement('div');
  leftInfo.style.display = 'flex';
  leftInfo.style.flexDirection = 'column';
  leftInfo.style.gap = '4px';
  
  if (options.timestamp) {
    const timeElement = document.createElement('div');
    timeElement.textContent = `🕒 ${options.timestamp}`;
    timeElement.style.opacity = '0.9';
    leftInfo.appendChild(timeElement);
  }
  
  if (options.location) {
    const locationElement = document.createElement('div');
    locationElement.textContent = options.location;
    locationElement.style.opacity = '0.8';
    leftInfo.appendChild(locationElement);
  }

  // 右侧水印
  const rightInfo = document.createElement('div');
  rightInfo.style.textAlign = 'right';
  
  const watermarkElement = document.createElement('div');
  watermarkElement.textContent = options.watermark || 'PetMind · 宠物灵魂摄影师';
  watermarkElement.style.fontSize = '14px';
  watermarkElement.style.fontWeight = '600';
  watermarkElement.style.letterSpacing = '1px';
  watermarkElement.style.opacity = '0.9';
  watermarkElement.style.textShadow = '0 1px 3px rgba(0,0,0,0.5)';
  
  const subWatermark = document.createElement('div');
  subWatermark.textContent = 'AI 读懂 TA 此刻的内心';
  subWatermark.style.fontSize = '10px';
  subWatermark.style.opacity = '0.7';
  subWatermark.style.marginTop = '2px';
  
  rightInfo.appendChild(watermarkElement);
  rightInfo.appendChild(subWatermark);

  // 添加视觉水印（重复背景）
  const visualWatermark = document.createElement('div');
  visualWatermark.style.position = 'absolute';
  visualWatermark.style.top = '0';
  visualWatermark.style.left = '0';
  visualWatermark.style.right = '0';
  visualWatermark.style.bottom = '0';
  visualWatermark.style.backgroundImage = 'url("data:image/svg+xml,%3Csvg width=\'200\' height=\'200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Ctext x=\'50%25\' y=\'50%25\' font-family=\'Arial\' font-size=\'14\' fill=\'rgba(255,255,255,0.03)\' text-anchor=\'middle\' dominant-baseline=\'middle\' transform=\'rotate(-45 100 100)\'%3EPetMind%3C/text%3E%3C/svg%3E")';
  visualWatermark.style.backgroundRepeat = 'repeat';
  visualWatermark.style.pointerEvents = 'none';
  visualWatermark.style.zIndex = '999';
  visualWatermark.style.opacity = '0.3';

  // 组装元素
  infoLayer.appendChild(leftInfo);
  infoLayer.appendChild(rightInfo);
  container.appendChild(visualWatermark);
  container.appendChild(infoLayer);

  // 设置容器样式
  container.style.overflow = 'hidden';
  container.style.borderRadius = '8px';
  container.style.boxShadow = '0 10px 40px rgba(0,0,0,0.3)';

  return container;
}

/**
 * 导出增强海报
 */
export async function exportEnhancedPoster(options: PosterOptions): Promise<string> {
  const {
    element,
    pixelRatio = 2,
    backgroundColor = '#0A0A1A',
    includeTimestamp = true,
    includeLocation = false,
    customWatermark,
    format = 'png',
    quality = 0.95
  } = options;

  try {
    // 获取额外数据
    let locationData: LocationData | null = null;
    if (includeLocation) {
      locationData = await getLocationData();
    }

    // 准备增强选项
    const enhanceOptions = {
      timestamp: includeTimestamp ? formatTimestamp() : undefined,
      location: locationData ? formatLocation(locationData) : undefined,
      watermark: customWatermark
    };

    // 创建增强元素
    const enhancedElement = createEnhancedPoster(element, enhanceOptions);
    
    // 临时添加到DOM进行渲染
    enhancedElement.style.position = 'fixed';
    enhancedElement.style.top = '-9999px';
    enhancedElement.style.left = '-9999px';
    enhancedElement.style.width = `${element.offsetWidth}px`;
    enhancedElement.style.height = `${element.offsetHeight}px`;
    document.body.appendChild(enhancedElement);

    // 导出配置
    const exportConfig = {
      pixelRatio,
      backgroundColor,
      quality,
      cacheBust: true,
      skipFonts: false,
      filter: (node: Node) => {
        // 跳过隐藏元素（text/comment 节点没有 style，需先判断类型）
        if (!(node instanceof HTMLElement)) return true;
        if (node.style.opacity === '0' || node.style.display === 'none') {
          return false;
        }
        return true;
      }
    };

    // 根据格式导出
    let dataUrl: string;
    switch (format) {
      case 'jpeg':
        dataUrl = await toJpeg(enhancedElement, exportConfig);
        break;
      case 'svg':
        dataUrl = await toSvg(enhancedElement, exportConfig);
        break;
      case 'png':
      default:
        dataUrl = await toPng(enhancedElement, exportConfig);
        break;
    }

    // 清理临时元素
    document.body.removeChild(enhancedElement);

    // 触发成功反馈
    triggerSuccessHaptic();

    return dataUrl;
  } catch (error) {
    console.error('[PosterEnhancer] 导出失败:', error);
    throw error;
  }
}

/**
 * 下载海报
 */
export function downloadPoster(dataUrl: string, filename: string = `petmind-${Date.now()}`): void {
  const link = document.createElement('a');
  link.download = `${filename}.png`;
  link.href = dataUrl;
  link.click();
}

/**
 * 分享海报（使用Web Share API）
 */
export async function sharePoster(dataUrl: string, title: string = 'PetMind · 宠物灵魂摄影师'): Promise<void> {
  try {
    // 转换为Blob
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const file = new File([blob], 'petmind.png', { type: 'image/png' });

    // 检查是否支持分享文件
    if (navigator.share && (navigator as any).canShare?.({ files: [file] })) {
      await navigator.share({
        files: [file],
        title,
        text: 'AI 读懂 TA 此刻的内心'
      });
    } else {
      // 降级为下载
      downloadPoster(dataUrl);
    }
  } catch (error) {
    console.warn('[PosterEnhancer] 分享失败，转为下载:', error);
    downloadPoster(dataUrl);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Canvas 直绘导出（绕过 html-to-image 的跨域 / 图片加载问题）
// ─────────────────────────────────────────────────────────────────────────────

export interface CanvasPosterOptions {
  /** 相机截帧 data URL */
  imageSrc: string;
  /** 宠物独白文字（null 时不绘制气泡）*/
  monologue: string | null;
  /** 主体标签，如 "CAT · HAPPY"（null 时不绘制）*/
  subjectTag: string | null;
  /** 海报宽度（CSS 像素）*/
  width: number;
  /** 海报高度（CSS 像素）*/
  height: number;
  /** 导出分辨率倍率，默认 2（视网膜）*/
  pixelRatio?: number;
}

/**
 * 用 Canvas 2D 直接绘制海报并导出 PNG data URL。
 * 避免 html-to-image 在 crossOrigin / 大 data URL 场景下渲染成全黑的问题。
 */
export async function drawPosterToCanvas(options: CanvasPosterOptions): Promise<string> {
  const { imageSrc, monologue, subjectTag, width, height, pixelRatio = 2 } = options;

  const canvas = document.createElement('canvas');
  canvas.width  = Math.round(width  * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(pixelRatio, pixelRatio);

  // ── 1. 黑色背景 ────────────────────────────────────────────────────────────
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // ── 2. 加载并绘制照片（cover 填充 + 亮度 0.72）─────────────────────────────
  const img = new Image();
  img.src = imageSrc;
  await new Promise<void>((resolve, reject) => {
    if (img.complete && img.naturalWidth > 0) { resolve(); return; }
    img.onload  = () => resolve();
    img.onerror = () => reject(new Error('照片加载失败'));
    setTimeout(() => reject(new Error('照片加载超时')), 8000);
  });

  // cover-fit 裁剪区域计算
  const imgAspect    = img.naturalWidth / img.naturalHeight;
  const canvasAspect = width / height;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (imgAspect > canvasAspect) {
    sw = img.naturalHeight * canvasAspect;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / canvasAspect;
    sy = (img.naturalHeight - sh) / 2;
  }

  // 导出用全亮度（与 AI 结果出来后的显示状态一致）
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  // ── 3. 渐变暗幕（仅底部轻压，保证文字可读）──────────────────────────────
  const veil = ctx.createLinearGradient(0, 0, 0, height);
  veil.addColorStop(0,    'rgba(0,0,0,0)');
  veil.addColorStop(0.55, 'rgba(0,0,0,0.08)');
  veil.addColorStop(1,    'rgba(0,0,0,0.42)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, width, height);

  // ── 4. 相框描边 ────────────────────────────────────────────────────────────
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth   = 1;
  ctx.strokeRect(14.5, 14.5, width - 29, height - 29);

  // ── 5. 气泡 ────────────────────────────────────────────────────────────────
  if (monologue) {
    const ORANGE   = '#FF8C00';
    const bubbleW  = Math.min(width * 0.88, 380);
    const padX     = 18;
    const padY     = 14;
    const fontSize = 17;
    const lineH    = fontSize * 1.5;

    ctx.font = `600 ${fontSize}px "PingFang SC", "Noto Sans SC", sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';

    const lines    = _wrapText(ctx, monologue, bubbleW - padX * 2);
    const bubbleH  = padY * 2 + lines.length * lineH;
    const bubbleX  = (width - bubbleW) / 2;
    const bubbleY  = height - 80 - bubbleH;

    // 背景（极低透明度，照片透出）+ 边框
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur  = 16;
    ctx.fillStyle   = 'rgba(255,255,255,0.10)';
    _roundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 16, 'fill');
    ctx.shadowBlur  = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth   = 1;
    _roundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 16, 'stroke');

    // 顶部高光线（模拟玻璃边缘反光）
    const hlGrad = ctx.createLinearGradient(bubbleX + 16, bubbleY, bubbleX + bubbleW - 16, bubbleY);
    hlGrad.addColorStop(0,   'rgba(255,255,255,0)');
    hlGrad.addColorStop(0.2, 'rgba(255,255,255,0.45)');
    hlGrad.addColorStop(0.8, 'rgba(255,255,255,0.45)');
    hlGrad.addColorStop(1,   'rgba(255,255,255,0)');
    ctx.strokeStyle = hlGrad;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.moveTo(bubbleX + 16, bubbleY + 1);
    ctx.lineTo(bubbleX + bubbleW - 16, bubbleY + 1);
    ctx.stroke();

    // 文字
    ctx.fillStyle = '#FFFFFF';
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, bubbleY + padY + i * lineH);
    });

    // 主体标签
    if (subjectTag) {
      ctx.font = '600 10px "PingFang SC", "Noto Sans SC", monospace';
      const tagW  = Math.min(ctx.measureText(subjectTag).width + 20, bubbleW * 0.6);
      const tagH  = 22;
      const tagX  = (width - tagW) / 2;
      const tagY  = bubbleY + bubbleH + 8;

      ctx.fillStyle   = 'rgba(14,7,2,0.84)';
      _roundRect(ctx, tagX, tagY, tagW, tagH, 6, 'fill');
      ctx.strokeStyle = 'rgba(255,140,0,0.36)';
      ctx.lineWidth   = 1;
      _roundRect(ctx, tagX, tagY, tagW, tagH, 6, 'stroke');

      ctx.fillStyle    = ORANGE;
      ctx.textBaseline = 'middle';
      ctx.fillText(subjectTag, width / 2, tagY + tagH / 2);
    }
  }

  // ── 6. 水印 ────────────────────────────────────────────────────────────────
  ctx.fillStyle    = 'rgba(255,255,255,0.38)';
  ctx.font         = '11px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor  = 'rgba(255,255,255,0.55)';
  ctx.shadowBlur   = 10;
  ctx.fillText('PetMind 🐾', width / 2, height - 20);
  ctx.shadowBlur   = 0;

  return canvas.toDataURL('image/png');
}

/** 中文友好的换行：逐字判断宽度 */
function _wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const char of text) {
    const test = line + char;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = char;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 绘制圆角矩形路径并 fill 或 stroke */
function _roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  r: number,
  mode: 'fill' | 'stroke',
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y,     x + w, y + r,     r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x,     y + h, x,     y + h - r, r);
  ctx.lineTo(x,     y + r);
  ctx.arcTo(x,     y,     x + r, y,         r);
  ctx.closePath();
  if (mode === 'fill') ctx.fill(); else ctx.stroke();
}

/**
 * 快速导出（简化API）
 */
export async function quickExport(
  element: HTMLElement,
  options: Partial<PosterOptions> = {}
): Promise<void> {
  const dataUrl = await exportEnhancedPoster({
    element,
    pixelRatio: 2,
    backgroundColor: '#0A0A1A',
    includeTimestamp: true,
    includeLocation: false,
    format: 'png',
    ...options
  });

  downloadPoster(dataUrl);
}
