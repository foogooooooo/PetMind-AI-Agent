/**
 * audioManager.ts — 全局 AudioContext 单例
 *
 * 解决 iOS Safari 的 Autoplay Policy 根本问题：
 *   同一页面内所有音效共享一个 AudioContext。
 *   用户第一次触发快门（用户手势）→ unlockAudio() 将 ctx 解锁为 running 状态。
 *   此后在任何时机（包括 useEffect、setTimeout 回调）调用 playSound() 均可出声，
 *   无需再次依赖用户手势。
 *
 * 使用规范：
 *   useEffect 内        → preloadSound(name, url)   预加载（无需手势）
 *   用户手势 callstack  → unlockAudio()              解锁（必须在手势内）
 *   任意时机            → playSound(name)            播放（解锁后随时可用）
 */

// ── 模块级单例（全 App 共享）────────────────────────────────────────────────
let _ctx:  AudioContext | null = null;
const _bufs = new Map<string, AudioBuffer>();

function _getCtx(): AudioContext {
  if (!_ctx) {
    _ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return _ctx;
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 在用户手势 callstack 内调用，将 AudioContext 从 suspended → running。
 * 解锁后，本 session 内 playSound() 随时可用，无需再次手势。
 */
export async function unlockAudio(): Promise<void> {
  try {
    const ctx = _getCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch { /* 静默降级 */ }
}

/**
 * 预加载音频文件并解码到缓冲区。
 * 纯计算操作，不受 Autoplay Policy 限制，可在 useEffect 中调用。
 */
export async function preloadSound(name: string, url: string): Promise<void> {
  try {
    const ctx = _getCtx();
    const res = await fetch(url);
    if (!res.ok) return;
    const raw = await res.arrayBuffer();
    _bufs.set(name, await ctx.decodeAudioData(raw));
  } catch { /* 静默降级 */ }
}

/**
 * 播放已预加载的音频。
 * 要求 unlockAudio() 已被调用过（AudioContext 处于 running 状态）。
 * 未解锁时静默失败，不抛出错误。
 * 新增：页面在后台时不播放音频，避免幽灵发声。
 */
export function playSound(name: string): void {
  const ctx = _ctx;
  const buf = _bufs.get(name);
  
  // 斩断后台幽灵发声：页面在后台时不播放音频
  if (document.hidden) {
    console.log("页面在后台，取消播放音频");
    return; 
  }
  
  if (!ctx || !buf || ctx.state !== 'running') return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start(0);
}
