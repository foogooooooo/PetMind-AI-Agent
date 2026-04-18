/**
 * cameraService.js — 摄像头服务（v2.0 快照模式更新）
 * 负责：摄像头初始化、权限管理、前后切换、Canvas 截帧 + JPEG 压缩
 *
 * v2.0 变更（AI_SPEC.md §4）：
 * - 截帧长边上限：1024px → 2048px（快照无延迟压力，高清图提升情绪识别精度）
 * - JPEG 质量起点：0.85 → 0.90
 * - 最大文件大小：800KB → 1536KB（1.5MB）
 */

// v2.0：2048px + 1.5MB（由环境变量控制，.env.example 中有说明）
const MAX_LONG_EDGE_PX =
  parseInt(import.meta.env.VITE_MAX_IMAGE_LONG_EDGE_PX) || 2048;
const MAX_IMAGE_SIZE_KB =
  parseInt(import.meta.env.VITE_MAX_IMAGE_SIZE_KB) || 1536;

// 当前摄像头状态
let currentStream = null;
let currentFacingMode = 'environment'; // 默认后置（拍宠物的主流场景）

/**
 * 初始化摄像头并绑定到 video 元素
 * @param {HTMLVideoElement} videoEl 摄像头画面的载体
 * @param {'environment'|'user'} facingMode 摄像头方向（environment=后置，user=前置）
 * @returns {Promise<MediaStream>}
 * @throws {DOMException} NotAllowedError 权限拒绝 / NotFoundError 无摄像头设备
 */
export async function initCamera(videoEl, facingMode = 'environment') {
  // 切换前先停止旧流，防止"摄像头被占用"错误
  if (currentStream) stopCamera();

  const constraints = {
    video: {
      facingMode,
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  };

  // getUserMedia 可能抛出：
  // - NotAllowedError：用户拒绝权限或浏览器策略阻止
  // - NotFoundError：设备无摄像头或被占用
  currentStream = await navigator.mediaDevices.getUserMedia(constraints);
  videoEl.srcObject = currentStream;
  currentFacingMode = facingMode;

  // 等待视频元数据加载（获取实际分辨率）
  await new Promise(resolve => {
    videoEl.onloadedmetadata = resolve;
  });

  await videoEl.play();
  return currentStream;
}

/**
 * 切换前后置摄像头
 * 切换期间会触发 stopCamera → initCamera，推理循环由调用方暂停/恢复
 * @param {HTMLVideoElement} videoEl
 */
export async function switchCamera(videoEl) {
  const newMode = currentFacingMode === 'environment' ? 'user' : 'environment';
  return initCamera(videoEl, newMode);
}

/**
 * 停止摄像头流，释放硬件资源
 * 必须调用，否则摄像头指示灯将持续亮起
 */
export function stopCamera() {
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop());
    currentStream = null;
  }
}

/**
 * 从 video 元素截取当前帧，等比缩放后压缩为 JPEG Base64
 * 文件若超过 MAX_IMAGE_SIZE_KB，会循环降低质量直至达标
 * @param {HTMLVideoElement} videoEl
 * @returns {Promise<{base64: string, width: number, height: number, sizeKB: number}>}
 */
export async function captureFrame(videoEl) {
  const { targetWidth, targetHeight } = calcTargetSize(
    videoEl.videoWidth,
    videoEl.videoHeight
  );

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, targetWidth, targetHeight);

  return compressToJpeg(canvas);
}

/**
 * 处理用户上传的图片文件（支持 JPG / PNG / HEIC）
 * 压缩逻辑与 captureFrame 完全一致
 * @param {File} file
 * @returns {Promise<{base64: string, width: number, height: number, sizeKB: number}>}
 */
export async function processUploadedFile(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);

      const { targetWidth, targetHeight } = calcTargetSize(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      resolve(await compressToJpeg(canvas));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('图片加载失败，可能是不支持的格式'));
    };

    img.src = objectUrl;
  });
}

/**
 * 计算等比缩放后的目标尺寸（长边不超过 MAX_LONG_EDGE_PX）
 */
function calcTargetSize(srcWidth, srcHeight) {
  const longEdge = Math.max(srcWidth, srcHeight);
  const scale = longEdge > MAX_LONG_EDGE_PX ? MAX_LONG_EDGE_PX / longEdge : 1;
  return {
    targetWidth: Math.round(srcWidth * scale),
    targetHeight: Math.round(srcHeight * scale),
  };
}

/**
 * 将 canvas 压缩为 JPEG Base64，自动降质直至满足文件大小约束
 */
async function compressToJpeg(canvas) {
  // v2.0：初始质量 0.90（原 0.85），每次降 0.05 直至满足文件大小约束
  let quality = 0.90;
  let base64;
  let sizeKB;

  do {
    base64 = canvas.toDataURL('image/jpeg', quality);
    // base64 字符串长度 × 0.75 ≈ 原始字节数
    sizeKB = Math.round((base64.length * 0.75) / 1024);
    quality -= 0.05;
  } while (sizeKB > MAX_IMAGE_SIZE_KB && quality >= 0.60);

  return {
    base64,
    width: canvas.width,
    height: canvas.height,
    sizeKB,
  };
}
