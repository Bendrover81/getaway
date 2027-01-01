/** Phone / small-window layout. Matches the Controls and Pause sheets. */
export function phoneUiOn() {
  try {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 900 || window.innerHeight <= 540;
  } catch (e) {
    return false;
  }
}

export function watchPhoneUi(fn) {
  if (typeof window === 'undefined' || typeof fn !== 'function') return () => {};
  const run = () => fn(phoneUiOn());
  window.addEventListener('resize', run);
  window.addEventListener('orientationchange', run);
  run();
  return () => {
    window.removeEventListener('resize', run);
    window.removeEventListener('orientationchange', run);
  };
}
