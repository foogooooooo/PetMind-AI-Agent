/**
 * audioService.js — PetMind 音效服务（v2.0 新增）
 *
 * 使用 Web Audio API 实现低延迟音效播放（< 5ms 触发延迟）。
 * 特别处理 iOS Safari 的 AudioContext 必须在用户手势中创建的限制。
 *
 * 三步工作流（严格遵循 DESIGN_SPEC §3.2）：
 *   1. preloadSounds()  → App 挂载时调用，预加载音效文件（ArrayBuffer，不创建 AudioContext）
 *   2. unlockAudio()    → 首次用户触摸（touchstart）时调用，创建并解锁 AudioContext
 *   3. playSound()      → 快门按下 / Reveal 时调用，低延迟播放
 *
 * 降级策略：任一环节失败均静默退出，音效缺失不影响核心功能
 *
 * 参考：DESIGN_SPEC §3.2 + PRD 非功能性需求（音效延迟 < 50ms）
 */

/** AudioContext 实例（延迟创建，需用户手势解锁）*/
let audioCtx = null;

/** 已解码的 AudioBuffer 缓存（可直接播放）*/
const soundBuffers = {};

/** 原始 ArrayBuffer 缓存（解锁前暂存，等待解码）*/
const rawBuffers = {};

/**
 * 步骤 1：预加载音效文件
 * App 挂载后立即调用，将音效文件以 ArrayBuffer 存入内存。
 * 此时不创建 AudioContext（iOS Safari 要求在用户手势中创建）。
 */
export async function preloadSounds() {
  const sounds = {
    shutter: '/shutter.wav',
    pop:     '/pop.wav',
  };

  await Promise.allSettled(
    Object.entries(sounds).map(async ([id, src]) => {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        rawBuffers[id] = await res.arrayBuffer();
      } catch (e) {
        // 音效素材尚未下载时静默失败，不阻断 App 启动
        console.warn(`[audioService] 音效加载失败：${id}（${src}）`, e.message);
      }
    })
  );
}

/**
 * 根据浏览器支持情况选择最优音频格式
 * ogg 体积更小；MP3 是 iOS Safari 的最终兜底
 */
function pickFormat(basePath, formats) {
  const audio = document.createElement('audio');
  for (const fmt of formats) {
    if (audio.canPlayType(`audio/${fmt}`) !== '') return `${basePath}.${fmt}`;
  }
  return `${basePath}.mp3`;
}

/**
 * 步骤 2：解锁 AudioContext 并解码所有预加载的音效
 *
 * 必须在 ShutterButton 的 touchstart 事件中调用（iOS Safari 限制）。
 * 调用一次后自动跳过（幂等）。
 *
 * 集成示例（ShutterButton 组件）：
 *   button.addEventListener('touchstart', () => unlockAudio(), { passive: true });
 */
export function unlockAudio() {
  if (audioCtx) return; // 已解锁，幂等

  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    // 解码所有已预加载的 ArrayBuffer
    for (const [id, rawBuf] of Object.entries(rawBuffers)) {
      if (!rawBuf) continue;
      // slice(0) 创建副本，防止 decodeAudioData 消耗原始 buffer
      audioCtx.decodeAudioData(rawBuf.slice(0))
        .then(decoded => { soundBuffers[id] = decoded; })
        .catch(e => console.warn(`[audioService] 解码失败：${id}`, e));
    }
  } catch (e) {
    // Web Audio API 不可用（极少数老浏览器），静默降级
    console.warn('[audioService] AudioContext 创建失败，音效静默降级', e);
    audioCtx = null;
  }
}

/**
 * 步骤 3：低延迟播放音效
 *
 * @param {'shutter' | 'pop'} soundId - 音效 ID
 * @param {number} [volume=1.0]       - 音量 0.0 ~ 1.0
 *
 * 无音效时静默退出（未 unlockAudio、素材未加载、不支持 Web Audio API）
 */
export function playSound(soundId, volume = 1.0) {
  if (!audioCtx || !soundBuffers[soundId]) return;

  const source = audioCtx.createBufferSource();
  source.buffer = soundBuffers[soundId];

  const gainNode = audioCtx.createGain();
  gainNode.gain.value = Math.max(0, Math.min(1, volume));

  source.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  source.start(0);
}

/**
 * 检查音效是否已解锁并可播放（供 UI 层显示提示）
 */
export function isAudioReady() {
  return audioCtx !== null && audioCtx.state === 'running';
}
