// Register the home-screen service worker. Updates skip the waiting worker
// so a new GitHub Pages deploy is not stuck behind an old cache.

export function registerHomeScreenApp() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './';
  const swUrl = `${base}sw.js`;
  const hadController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.register(swUrl, { scope: base, updateViaCache: 'none' }).then((reg) => {
    const ping = () => { try { reg.update(); } catch (e) { /* ignore */ } };
    ping();
    window.addEventListener('focus', ping);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') ping();
    });
  }).catch(() => { /* private mode / unsupported */ });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    try { window.location.reload(); } catch (e) { /* ignore */ }
  });
}
