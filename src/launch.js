// ---------------------------------------------------------------------------
// launch.js  -  GoatCounter and feedback hooks. Both stay inert while the
// matching config value is empty.
// ---------------------------------------------------------------------------
import { GOATCOUNTER_CODE, FEEDBACK_FORM_URL } from './config.js';

export function goatCounterConfig(code = GOATCOUNTER_CODE) {
  const goatCode = String(code || '').trim();
  if (!goatCode) return null;
  return {
    scriptSrc: 'https://gc.zgo.at/count.js',
    endpoint: `https://${goatCode}.goatcounter.com/count`,
  };
}

/** Inject GoatCounter only when a site code is set. Returns true if added. */
export function injectGoatCounter(doc, code = GOATCOUNTER_CODE) {
  const cfg = goatCounterConfig(code);
  if (!cfg || !doc || !doc.head || typeof doc.createElement !== 'function') return false;
  const tag = doc.createElement('script');
  tag.async = true;
  tag.src = cfg.scriptSrc;
  if (tag.dataset) tag.dataset.goatcounter = cfg.endpoint;
  else if (typeof tag.setAttribute === 'function') tag.setAttribute('data-goatcounter', cfg.endpoint);
  doc.head.appendChild(tag);
  return true;
}

/** Feedback opens only for a non-empty https:// URL. */
export function liveFeedbackUrl(url = FEEDBACK_FORM_URL) {
  const href = String(url || '').trim();
  if (!href.startsWith('https://')) return '';
  return href;
}

export function feedbackEnabled(url = FEEDBACK_FORM_URL) {
  return !!liveFeedbackUrl(url);
}
