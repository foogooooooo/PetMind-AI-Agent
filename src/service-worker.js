/**
 * PetMind Service Worker - 商业化品质优化
 * 
 * 功能：
 * 1. 离线资源缓存
 * 2. 网络优先策略
 * 3. 推送通知支持
 * 4. 后台同步
 * 
 * Workbox注入标记：self.__WB_MANIFEST
 */

const CACHE_NAME = 'petmind-v1.0';
const OFFLINE_URL = '/offline.html';

// Workbox注入点
const manifest = self.__WB_MANIFEST;

// 需要缓存的资源
const STATIC_RESOURCES = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  // 图标
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png',
  // 音效
  '/sounds/*',
  // 字体和其他静态资源
];

// 安装事件 - 缓存核心资源
self.addEventListener('install', (event) => {
  console.log('[Service Worker] 安装中...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[Service Worker] 缓存核心资源');
        
        // 缓存静态资源
        const cachePromises = STATIC_RESOURCES.map(resource => {
          return cache.add(resource).catch(err => {
            console.warn(`[Service Worker] 缓存失败: ${resource}`, err);
          });
        });
        
        // 缓存Workbox注入的资源
        if (manifest && Array.isArray(manifest)) {
          manifest.forEach(({ url, revision }) => {
            cachePromises.push(
              cache.add(url).catch(err => {
                console.warn(`[Service Worker] 缓存注入资源失败: ${url}`, err);
              })
            );
          });
        }
        
        return Promise.all(cachePromises);
      })
      .then(() => {
        console.log('[Service Worker] 安装完成');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[Service Worker] 安装失败:', error);
      })
  );
});

// 激活事件 - 清理旧缓存
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] 激活中...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[Service Worker] 删除旧缓存:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('[Service Worker] 激活完成');
      return self.clients.claim();
    })
  );
});

// 获取事件 - 网络优先策略
self.addEventListener('fetch', (event) => {
  // 跳过非GET请求和chrome扩展
  if (event.request.method !== 'GET' || 
      event.request.url.startsWith('chrome-extension://')) {
    return;
  }

  // 处理API请求
  if (event.request.url.includes('open.bigmodel.cn')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // 缓存API响应（短期）
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return response;
        })
        .catch(() => {
          // 网络失败时尝试从缓存获取
          return caches.match(event.request);
        })
    );
    return;
  }

  // 静态资源：缓存优先，网络回退
  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          console.log('[Service Worker] 从缓存返回:', event.request.url);
          return cachedResponse;
        }

        // 不在缓存中，从网络获取
        return fetch(event.request)
          .then((response) => {
            // 检查响应是否有效
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // 克隆响应以缓存
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // 网络失败且不在缓存中，返回离线页面
            if (event.request.destination === 'document') {
              return caches.match(OFFLINE_URL);
            }
            return new Response('网络连接失败', {
              status: 408,
              headers: { 'Content-Type': 'text/plain' }
            });
          });
      })
  );
});

// 推送通知事件
self.addEventListener('push', (event) => {
  console.log('[Service Worker] 推送通知:', event);
  
  if (!event.data) return;
  
  const data = event.data.json();
  const options = {
    body: data.body || 'PetMind 有新消息',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'PetMind', options)
  );
});

// 通知点击事件
self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] 通知被点击');
  
  event.notification.close();
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // 如果已经有打开的窗口，聚焦它
        for (const client of clientList) {
          if (client.url === event.notification.data.url && 'focus' in client) {
            return client.focus();
          }
        }
        // 否则打开新窗口
        if (clients.openWindow) {
          return clients.openWindow(event.notification.data.url);
        }
      })
  );
});

// 后台同步事件
self.addEventListener('sync', (event) => {
  console.log('[Service Worker] 后台同步:', event.tag);
  
  if (event.tag === 'sync-photos') {
    event.waitUntil(syncPhotos());
  }
});

// 同步照片函数
async function syncPhotos() {
  console.log('[Service Worker] 同步照片中...');
  // 这里可以实现照片同步逻辑
  return Promise.resolve();
}
