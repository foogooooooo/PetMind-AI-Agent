/**
 * imageCompressor.ts — 图片压缩工具（商业化品质优化）
 * 
 * 功能：将发送给 Vision API 的图片宽度限制在 1024px 以内，并压缩质量到 0.7
 * 目标：大幅缩短"读心仪式"的等待时间，节省 API Token
 */

/**
 * 压缩图片到指定尺寸和质量
 * @param dataUrl 原始图片的 data URL
 * @param maxWidth 最大宽度（默认1024px）
 * @param quality 压缩质量（0-1，默认0.7）
 * @returns 压缩后的图片 data URL
 */
export async function compressImage(
  dataUrl: string,
  maxWidth: number = 1024,
  quality: number = 0.7
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }
      
      // 计算新尺寸
      let width = img.width;
      let height = img.height;
      
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      
      // 设置canvas尺寸
      canvas.width = width;
      canvas.height = height;
      
      // 绘制并压缩
      ctx.drawImage(img, 0, 0, width, height);
      
      // 转换为压缩的 data URL
      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve(compressedDataUrl);
    };
    
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    
    img.src = dataUrl;
  });
}

/**
 * 从 data URL 中提取纯 base64 字符串
 * @param dataUrl data URL
 * @returns 纯 base64 字符串
 */
export function extractBase64(dataUrl: string): string {
  // 移除 data URL 前缀
  const base64Match = dataUrl.match(/^data:image\/\w+;base64,(.+)$/);
  if (base64Match && base64Match[1]) {
    return base64Match[1];
  }
  // 如果已经是纯 base64，直接返回
  return dataUrl;
}

/**
 * 检查图片是否需要压缩
 * @param dataUrl 图片 data URL
 * @param maxWidth 最大宽度阈值
 * @returns Promise<boolean> 是否需要压缩
 */
export async function needsCompression(dataUrl: string, maxWidth: number = 1024): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve(img.width > maxWidth);
    };
    img.onerror = () => {
      // 如果无法加载图片，假设需要压缩
      resolve(true);
    };
    img.src = dataUrl;
  });
}
