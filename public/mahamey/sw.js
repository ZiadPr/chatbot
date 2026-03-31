// Service Worker - مهامي PWA
// تطوير: زياد يحيى زكريا - فريق ZIADPWA

const CACHE_NAME = 'mahamey-v1.0.0';
const STATIC_CACHE = 'mahamey-static-v1.0.0';
const DYNAMIC_CACHE = 'mahamey-dynamic-v1.0.0';

const STATIC_ASSETS = [
    './',
    './index.html',
    './css/style.css',
    './css/themes.css',
    './js/app.js',
    './js/reports.js',
    './js/backup.js',
    './js/notifications.js',
    './manifest.json',
    './icons/icon-512x512.jpg'
];

// تثبيت Service Worker
self.addEventListener('install', (event) => {
    console.log('[SW] جاري التثبيت...');
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('[SW] تخزين الملفات الثابتة');
                return cache.addAll(STATIC_ASSETS);
            })
            .then(() => {
                console.log('[SW] تم التثبيت بنجاح');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('[SW] خطأ في التثبيت:', error);
            })
    );
});

// تفعيل Service Worker
self.addEventListener('activate', (event) => {
    console.log('[SW] جاري التفعيل...');
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((name) => name !== STATIC_CACHE && name !== DYNAMIC_CACHE)
                        .map((name) => {
                            console.log('[SW] حذف الذاكرة القديمة:', name);
                            return caches.delete(name);
                        })
                );
            })
            .then(() => {
                console.log('[SW] تم التفعيل بنجاح');
                return self.clients.claim();
            })
    );
});

// استراتيجية الشبكة أولاً ثم الذاكرة
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // تجاهل طلبات chrome-extension
    if (url.protocol === 'chrome-extension:') {
        return;
    }

    // للملفات الثابتة: الذاكرة أولاً
    if (STATIC_ASSETS.some(asset => request.url.includes(asset.replace('./', '')))) {
        event.respondWith(
            caches.match(request)
                .then((cachedResponse) => {
                    if (cachedResponse) {
                        return cachedResponse;
                    }
                    return fetch(request)
                        .then((networkResponse) => {
                            return caches.open(STATIC_CACHE)
                                .then((cache) => {
                                    cache.put(request, networkResponse.clone());
                                    return networkResponse;
                                });
                        });
                })
        );
        return;
    }

    // للطلبات الأخرى: الشبكة أولاً مع الرجوع للذاكرة
    event.respondWith(
        fetch(request)
            .then((networkResponse) => {
                // تخزين النسخة في الذاكرة الديناميكية
                if (networkResponse.ok) {
                    const responseClone = networkResponse.clone();
                    caches.open(DYNAMIC_CACHE)
                        .then((cache) => {
                            cache.put(request, responseClone);
                        });
                }
                return networkResponse;
            })
            .catch(() => {
                // الرجوع للذاكرة في حالة عدم الاتصال
                return caches.match(request)
                    .then((cachedResponse) => {
                        if (cachedResponse) {
                            return cachedResponse;
                        }
                        // إرجاع صفحة عدم الاتصال
                        if (request.headers.get('accept').includes('text/html')) {
                            return caches.match('./index.html');
                        }
                    });
            })
    );
});

// استقبال الرسائل من التطبيق
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data && event.data.type === 'CLEAR_CACHE') {
        caches.keys().then((names) => {
            names.forEach((name) => {
                caches.delete(name);
            });
        });
    }
});

// التعامل مع الإشعارات
self.addEventListener('push', (event) => {
    if (!event.data) return;

    const data = event.data.json();
    const options = {
        body: data.body || 'لديك إشعار جديد',
        icon: './icons/icon-512x512.jpg',
        badge: './icons/icon-512x512.jpg',
        vibrate: [100, 50, 100],
        data: data.data || {},
        dir: 'rtl',
        lang: 'ar',
        actions: [
            { action: 'open', title: 'فتح' },
            { action: 'close', title: 'إغلاق' }
        ]
    };

    event.waitUntil(
        self.registration.showNotification(data.title || 'مهامي', options)
    );
});

// التعامل مع النقر على الإشعارات
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    if (event.action === 'open' || !event.action) {
        event.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true })
                .then((clientList) => {
                    // البحث عن نافذة مفتوحة
                    for (const client of clientList) {
                        if (client.url.includes('mahamey') && 'focus' in client) {
                            return client.focus();
                        }
                    }
                    // فتح نافذة جديدة
                    if (clients.openWindow) {
                        return clients.openWindow('./');
                    }
                })
        );
    }
});

// مزامنة الخلفية
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-tasks') {
        event.waitUntil(syncTasks());
    }
});

async function syncTasks() {
    console.log('[SW] مزامنة المهام...');
    // يمكن إضافة منطق المزامنة هنا
}

// التحديث الدوري
self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'update-tasks') {
        event.waitUntil(updateTasks());
    }
});

async function updateTasks() {
    console.log('[SW] تحديث المهام...');
    // يمكن إضافة منطق التحديث هنا
}

console.log('[SW] Service Worker محمل - مهامي PWA');
