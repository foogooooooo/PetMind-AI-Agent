import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs   from 'fs';

// 自动加载 mkcert 证书，未生成则降级 HTTP
function loadLocalCerts() {
  const cert = path.resolve(__dirname, 'localhost+1.pem');
  const key  = path.resolve(__dirname, 'localhost+1-key.pem');
  if (fs.existsSync(cert) && fs.existsSync(key)) {
    return { cert: fs.readFileSync(cert), key: fs.readFileSync(key) };
  }
  return undefined;
}

export default defineConfig(({ mode }) => {
  const certs = loadLocalCerts();
  const isProduction = mode === 'production';

  return {
  base: '/',
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    https: certs,          // 有证书 → HTTPS；无证书 → HTTP（自动降级）
    port: 5173,
    host: '0.0.0.0',       // 监听所有网卡，手机可通过局域网 IP 访问
    hmr: {
      host: '192.168.1.111',
      port: 5173,
      protocol: certs ? 'wss' : 'ws',  // HTTPS 必须用 wss，否则热更新断连
    },
    cors: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: isProduction ? false : 'inline',
    rollupOptions: {
      output: {
        manualChunks: undefined, // 禁用代码分割，避免路径问题
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && /\.(png|jpe?g|svg|gif|ico)$/.test(assetInfo.name)) {
            return 'assets/images/[name]-[hash][extname]';
          }
          if (assetInfo.name && /\.(mp3|ogg|wav)$/.test(assetInfo.name)) {
            return 'assets/sounds/[name]-[hash][extname]';
          }
          if (assetInfo.name && /\.(woff|woff2|ttf|eot)$/.test(assetInfo.name)) {
            return 'assets/fonts/[name]-[hash][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
      },
    },
    // 确保静态资源路径正确
    assetsInlineLimit: 4096, // 4kb 以下内联
  },
  };
});
