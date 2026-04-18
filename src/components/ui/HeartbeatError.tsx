/**
 * HeartbeatError.tsx — 心电图断开错误组件
 * 
 * 商业化品质优化：当API超时或报错时，显示精美的心电图断开视觉效果
 * 配合宠物语气的报错文案，提升用户体验
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { triggerErrorHaptic } from '../../lib/motionEnhancer';

interface HeartbeatErrorProps {
  message?: string;
  onRetry?: () => void;
  autoRetry?: boolean;
  retryDelay?: number;
}

const HeartbeatError = ({
  message = "主子刚才走神了，再拍一次？",
  onRetry,
  autoRetry = false,
  retryDelay = 5000,
}: HeartbeatErrorProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const [isAnimating, setIsAnimating] = useState(true);
  const [retryCountdown, setRetryCountdown] = useState(retryDelay / 1000);

  // 触发错误震动
  useEffect(() => {
    triggerErrorHaptic();
  }, []);

  // 心电图动画
  useEffect(() => {
    if (!canvasRef.current || !isAnimating) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerY = height / 2;
    
    let time = 0;
    const amplitude = 20;
    const frequency = 0.05;
    const lineWidth = 3;
    const glowIntensity = 15;

    // 心电图颜色渐变
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, '#FF3366');
    gradient.addColorStop(0.5, '#FF8C00');
    gradient.addColorStop(1, '#FF3366');

    const drawHeartbeat = () => {
      // 清除画布
      ctx.clearRect(0, 0, width, height);

      // 绘制背景网格
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      
      // 水平网格线
      for (let y = 0; y < height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      
      // 垂直网格线
      for (let x = 0; x < width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // 绘制心电图基线
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(width, centerY);
      ctx.stroke();

      // 绘制心电图
      ctx.beginPath();
      ctx.moveTo(0, centerY);

      for (let x = 0; x < width; x++) {
        const t = time + x * frequency;
        
        // 正常心跳波形
        let y = centerY;
        
        if (x < width * 0.6) {
          // 正常心跳区域
          y += Math.sin(t) * amplitude;
          y += Math.sin(t * 2) * amplitude * 0.3;
          y += Math.sin(t * 0.5) * amplitude * 0.2;
        } else {
          // 断开区域 - 逐渐衰减
          const progress = (x - width * 0.6) / (width * 0.4);
          const decay = Math.max(0, 1 - progress * 3);
          y += Math.sin(t) * amplitude * decay;
          
          // 添加随机噪点模拟信号丢失
          if (progress > 0.3) {
            y += (Math.random() - 0.5) * amplitude * 2 * (1 - decay);
          }
        }

        ctx.lineTo(x, y);
      }

      // 心电图主线条
      ctx.strokeStyle = gradient;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 添加发光效果
      ctx.shadowColor = '#FF3366';
      ctx.shadowBlur = glowIntensity;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 绘制心跳点
      const heartbeatPoints = [
        { x: width * 0.2, size: 6 },
        { x: width * 0.35, size: 8 },
        { x: width * 0.5, size: 6 },
        { x: width * 0.55, size: 4 },
      ];

      heartbeatPoints.forEach(point => {
        if (point.x < width * 0.6) {
          const t = time + point.x * frequency;
          const y = centerY + Math.sin(t) * amplitude;
          
          // 心跳点
          ctx.beginPath();
          ctx.arc(point.x, y, point.size, 0, Math.PI * 2);
          ctx.fillStyle = '#FF3366';
          ctx.fill();
          
          // 心跳点发光
          ctx.shadowColor = '#FF3366';
          ctx.shadowBlur = 15;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });

      // 绘制断开标志
      const breakX = width * 0.7;
      ctx.beginPath();
      ctx.arc(breakX, centerY, 12, 0, Math.PI * 2);
      ctx.strokeStyle = '#FF3366';
      ctx.lineWidth = 3;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(breakX - 8, centerY - 8);
      ctx.lineTo(breakX + 8, centerY + 8);
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(breakX - 8, centerY + 8);
      ctx.lineTo(breakX + 8, centerY - 8);
      ctx.stroke();

      time += 0.05;

      animationRef.current = requestAnimationFrame(drawHeartbeat);
    };

    drawHeartbeat();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isAnimating]);

  // 自动重试倒计时
  useEffect(() => {
    if (!autoRetry || !onRetry) return;

    const interval = setInterval(() => {
      setRetryCountdown((prev: number) => {
        if (prev <= 1) {
          clearInterval(interval);
          onRetry();
          return retryDelay / 1000;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [autoRetry, onRetry, retryDelay]);

  const handleRetry = () => {
    if (onRetry) {
      triggerErrorHaptic();
      onRetry();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      style={styles.container}
    >
      <div style={styles.content}>
        {/* 心电图动画 */}
        <div style={styles.canvasContainer}>
          <canvas
            ref={canvasRef}
            width={400}
            height={150}
            style={styles.canvas}
          />
          
          {/* 信号强度指示器 */}
          <div style={styles.signalIndicator}>
            <div style={styles.signalBars}>
              {[1, 2, 3, 4, 5].map((bar) => (
                <div
                  key={bar}
                  style={{
                    ...styles.signalBar,
                    height: bar * 10,
                    opacity: bar > 2 ? 0.3 : 1,
                    animationDelay: `${bar * 0.1}s`,
                  }}
                />
              ))}
            </div>
            <span style={styles.signalText}>信号丢失</span>
          </div>
        </div>

        {/* 错误信息 */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          style={styles.messageContainer}
        >
          <div style={styles.icon}>💔</div>
          <h2 style={styles.title}>心灵连接中断</h2>
          <p style={styles.message}>{message}</p>
          
          {/* 技术信息（开发调试用） */}
          <details style={styles.techDetails}>
            <summary style={styles.techSummary}>技术详情</summary>
            <p style={styles.techText}>
              • API 请求超时（>30s）<br/>
              • 网络连接不稳定<br/>
              • 智谱 AI 服务暂时不可用<br/>
              • 建议检查网络后重试
            </p>
          </details>
        </motion.div>

        {/* 操作按钮 */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          style={styles.actions}
        >
          {onRetry && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleRetry}
              style={styles.retryButton}
            >
              🔄 重新连接
              {autoRetry && (
                <span style={styles.countdown}>
                  ({retryCountdown}s)
                </span>
              )}
            </motion.button>
          )}
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsAnimating(!isAnimating)}
            style={styles.toggleButton}
          >
            {isAnimating ? '⏸️ 暂停动画' : '▶️ 播放动画'}
          </motion.button>
        </motion.div>

        {/* 宠物提示 */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.5 }}
          style={styles.petTip}
        >
          <span style={styles.tipIcon}>🐾</span>
          <span style={styles.tipText}>
            提示：确保宠物在画面中，光线充足，网络稳定
          </span>
        </motion.div>
      </div>
    </motion.div>
  );
};

const styles = {
  container: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #0A0A1A 0%, #1A0A2A 100%)',
    zIndex: 9999,
    padding: 20,
  },
  
  content: {
    maxWidth: 500,
    width: '100%',
    textAlign: 'center' as const,
  },
  
  canvasContainer: {
    position: 'relative' as const,
    marginBottom: 30,
  },
  
  canvas: {
    width: '100%',
    height: 150,
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 12,
    border: '1px solid rgba(255, 51, 102, 0.3)',
    boxShadow: '0 0 30px rgba(255, 51, 102, 0.2)',
  },
  
  signalIndicator: {
    position: 'absolute' as const,
    top: 10,
    right: 10,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  
  signalBars: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 3,
    height: 25,
  },
  
  signalBar: {
    width: 4,
    background: '#FF3366',
    borderRadius: 2,
    animation: 'signalPulse 1.5s ease-in-out infinite',
  },
  
  signalText: {
    color: '#FF3366',
    fontSize: 10,
    fontWeight: 600 as const,
    letterSpacing: '0.5px',
  },
  
  messageContainer: {
    marginBottom: 30,
  },
  
  icon: {
    fontSize: 48,
    marginBottom: 16,
    animation: 'heartbeat 2s ease-in-out infinite',
  },
  
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 700 as const,
    margin: '0 0 12px 0',
    letterSpacing: '1px',
  },
  
  message: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 16,
    lineHeight: 1.6,
    margin: '0 0 20px 0',
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
  },
  
  techDetails: {
    background: 'rgba(255, 51, 102, 0.1)',
    border: '1px solid rgba(255, 51, 102, 0.3)',
    borderRadius: 8,
    padding: 12,
    marginTop: 20,
    textAlign: 'left' as const,
  },
  
  techSummary: {
    color: '#FF3366',
    fontSize: 12,
    fontWeight: 600 as const,
    cursor: 'pointer',
    outline: 'none',
  },
  
  techText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    lineHeight: 1.5,
    marginTop: 8,
    fontFamily: 'monospace',
  },
  
  actions: {
    display: 'flex',
    gap: 12,
    justifyContent: 'center',
    marginBottom: 20,
  },
  
  retryButton: {
    background: 'linear-gradient(135deg, #FF3366 0%, #FF8C00 100%)',
    border: 'none',
    borderRadius: 25,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 600 as const,
    padding: '12px 24px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 180,
    justifyContent: 'center',
    boxShadow: '0 4px 20px rgba(255, 51, 102, 0.4)',
    transition: 'all 0.3s ease',
  },
  
  countdown: {
    fontSize: 12,
    opacity: 0.8,
  },
  
  toggleButton: {
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 25,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 500 as const,
    padding: '12px 20px',
    cursor: 'pointer',
    minWidth: 140,
  },
  
  petTip: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: 'rgba(255, 140, 0, 0.1)',
    border: '1px solid rgba(255, 140, 0, 0.3)',
    borderRadius: 20,
    padding: '10px 16px',
    marginTop: 20,
  },
  
  tipIcon: {
    fontSize: 16,
  },
  
  tipText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    fontWeight: 500 as const,
  },
};

// 添加CSS动画
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes heartbeat {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.1); }
  }
  
  @keyframes signalPulse {
    0%, 100% { opacity: 0.3; }
    50% { opacity: 1; }
  }
`;
document.head.appendChild(styleSheet);

export default HeartbeatError;
