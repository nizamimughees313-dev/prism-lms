/* Prism LMS service worker — app-shell offline support only.
 *
 * Caches ONLY same-origin static app-shell files (HTML/CSS/JS/icons/manifest).
 * NEVER caches Supabase API/Auth traffic or any cross-origin / authorized
 * request: live data always needs the network, so nothing stale or private
 * is ever served from cache. Bump CACHE_VERSION on shell changes.
 */
'use strict';

var CACHE_VERSION = 'prism-shell-v5';

var APP_SHELL = [
  './',
  './index.html',
  './landing.html',
  './styles.css',
  './app.js',
  './db.js',
  './data.js',
  './supabase-config.js',
  './vendor/qrcode.js',
  './vendor/supabase.js',
  './manifest.webmanifest',
  './icons/icon.svg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return key === CACHE_VERSION ? null : caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function isNeverCache(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  // Supabase API / Auth / Realtime / Storage — always network, never cache.
  if (/(^|\.)supabase\.co$/.test(url.hostname)) return true;
  if (/\/(auth|rest|realtime|storage)\/v1\//.test(url.pathname)) return true;
  // Any authorized request is private by definition.
  if (request.headers && request.headers.get('authorization')) return true;
  // Cross-origin requests (embeds, fonts, CDNs) are not ours to cache.
  if (url.origin !== self.location.origin) return true;
  return false;
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (isNeverCache(request, url)) return; // default network behaviour

  var isShellCode = /\.(?:html|css|js|webmanifest)$/.test(url.pathname);
  if (request.mode === 'navigate' || isShellCode) {
    // Network-first for pages and shell code so deploys land immediately;
    // cached shell (requested file/page, else index) only when offline.
    event.respondWith(
      fetch(request)
        .then(function (response) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put(request, copy);
          });
          return response;
        })
        .catch(function () {
          return caches.match(request, { ignoreSearch: true })
            .then(function (cached) {
              return cached || caches.match('./index.html');
            });
        })
    );
    return;
  }

  // Cache-first for same-origin static assets, refreshing the cache in the
  // background when the network answers.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_VERSION).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      });
      return cached || network;
    })
  );
});
