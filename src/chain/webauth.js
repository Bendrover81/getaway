// XPR Network WebAuth session. The Proton Web SDK is loaded only in the
// browser, and only when a connect / restore / transact call needs it.
// Cancel, offline, and missing SDK all resolve to a quiet disconnected state.

import {
  APP_NAME, WALLET_TYPES, chainId, rpcEndpoints, NETWORK,
} from './config.js';
import { devOn } from '../dev.js';

const listeners = new Set();

const state = {
  status: 'idle', // idle | connecting | connected | error
  account: '',
  permission: '',
  error: '',
  network: NETWORK,
  restored: false,
};

let linkRef = null;
let sessionRef = null;
let sdkLoader = null;
let connectGen = 0;

function emit() {
  const snap = walletSnapshot();
  for (const fn of listeners) {
    try { fn(snap); } catch (e) { /* listener errors stay local */ }
  }
}

function setState(patch) {
  Object.assign(state, patch);
  emit();
}

export function walletSnapshot() {
  return {
    status: state.status,
    account: state.account,
    permission: state.permission,
    error: state.error,
    network: state.network,
    restored: state.restored,
    connected: state.status === 'connected' && !!state.account,
  };
}

export function onWalletChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function connectedAccount() {
  return state.status === 'connected' ? state.account : '';
}

export function isWalletConnected() {
  return !!connectedAccount();
}

function browserOnline() {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  } catch (e) { /* ignore */ }
  return true;
}

async function loadSdk() {
  if (sdkLoader) return sdkLoader;
  sdkLoader = import('@proton/web-sdk')
    .then((mod) => mod.default || mod.ConnectWallet || mod)
    .catch((err) => {
      sdkLoader = null;
      throw err;
    });
  return sdkLoader;
}

function sdkOptions(restoreSession) {
  return {
    linkOptions: {
      endpoints: rpcEndpoints(),
      chainId: chainId(),
      restoreSession: !!restoreSession,
    },
    transportOptions: {
      requestAccount: APP_NAME,
    },
    selectorOptions: {
      walletType: 'webauth',
      enabledWalletTypes: WALLET_TYPES,
    },
    uiOptions: {
      appInfo: { name: APP_NAME },
      theme: 'dark',
    },
  };
}

function readSession(result) {
  const session = result?.session;
  const actor = session?.auth?.actor || result?.auth?.actor || '';
  const permission = session?.auth?.permission || result?.auth?.permission || 'active';
  return { session, link: result?.link || null, actor, permission, error: result?.error };
}

function friendlyError(err, fallback) {
  const text = String(err?.message || err || fallback || 'Wallet request failed');
  if (/cancel|closed|abort|denied/i.test(text)) return 'Wallet login cancelled.';
  if (/offline|network|fetch|failed to fetch/i.test(text)) return 'Network unavailable. Free play still works.';
  return text;
}

function applyDevWallet() {
  if (!devOn()) return false;
  try {
    const account = String(new URLSearchParams(location.search).get('wallet') || '').trim().toLowerCase();
    if (!account) return false;
    linkRef = null;
    sessionRef = null;
    setState({
      status: 'connected',
      account,
      permission: 'active',
      error: '',
      restored: true,
    });
    return true;
  } catch (e) {
    return false;
  }
}

export function cancelWalletConnect() {
  connectGen += 1;
  if (state.status === 'connecting') {
    setState({
      status: 'idle',
      account: '',
      permission: '',
      error: 'Wallet login cancelled.',
      restored: false,
    });
  }
  return walletSnapshot();
}

export async function restoreWalletSession() {
  if (typeof window === 'undefined') return walletSnapshot();
  if (applyDevWallet()) return walletSnapshot();
  if (!browserOnline()) {
    setState({ status: 'idle', error: '', restored: false });
    return walletSnapshot();
  }
  setState({ status: 'connecting', error: '' });
  try {
    const ProtonWebSDK = await loadSdk();
    const result = await ProtonWebSDK(sdkOptions(true));
    const parsed = readSession(result);
    if (parsed.actor) {
      linkRef = parsed.link;
      sessionRef = parsed.session;
      setState({
        status: 'connected',
        account: parsed.actor,
        permission: parsed.permission,
        error: '',
        restored: true,
      });
    } else {
      linkRef = null;
      sessionRef = null;
      setState({
        status: 'idle', account: '', permission: '', error: '', restored: false,
      });
    }
  } catch (err) {
    linkRef = null;
    sessionRef = null;
    setState({
      status: 'idle',
      account: '',
      permission: '',
      error: '',
      restored: false,
    });
    void err;
  }
  return walletSnapshot();
}

export async function connectWallet() {
  if (typeof window === 'undefined') {
    setState({ status: 'error', error: 'Wallet login needs a browser.' });
    return walletSnapshot();
  }
  if (applyDevWallet()) return walletSnapshot();
  if (state.status === 'connecting') return walletSnapshot();
  if (!browserOnline()) {
    setState({ status: 'error', error: 'You appear to be offline. Free play still works.' });
    return walletSnapshot();
  }
  const gen = ++connectGen;
  setState({ status: 'connecting', error: '' });
  const onFocus = () => {
    setTimeout(() => {
      if (gen === connectGen && state.status === 'connecting') cancelWalletConnect();
    }, 2500);
  };
  let popupRef = null;
  let openPatched = false;
  const originalOpen = typeof window !== 'undefined' ? window.open : null;
  let popupPoll = null;
  try {
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
      window.open = function patchedOpen(...args) {
        popupRef = originalOpen.apply(window, args);
        return popupRef;
      };
      openPatched = true;
      popupPoll = setInterval(() => {
        if (gen !== connectGen || state.status !== 'connecting') return;
        if (popupRef && popupRef.closed) cancelWalletConnect();
      }, 300);
    }
    const ProtonWebSDK = await loadSdk();
    const result = await Promise.race([
      ProtonWebSDK(sdkOptions(false)),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Wallet login cancelled.')), 90000);
      }),
    ]);
    if (gen !== connectGen) return walletSnapshot();
    const parsed = readSession(result);
    if (parsed.error && !parsed.actor) {
      throw parsed.error;
    }
    if (!parsed.actor) {
      setState({ status: 'idle', account: '', permission: '', error: 'Wallet login cancelled.', restored: false });
      return walletSnapshot();
    }
    linkRef = parsed.link;
    sessionRef = parsed.session;
    setState({
      status: 'connected',
      account: parsed.actor,
      permission: parsed.permission,
      error: '',
      restored: false,
    });
  } catch (err) {
    if (gen !== connectGen) return walletSnapshot();
    linkRef = null;
    sessionRef = null;
    setState({
      status: 'idle',
      account: '',
      permission: '',
      error: friendlyError(err, 'Wallet login cancelled.'),
      restored: false,
    });
  } finally {
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', onFocus);
      if (openPatched && originalOpen) window.open = originalOpen;
      if (popupPoll) clearInterval(popupPoll);
    }
  }
  return walletSnapshot();
}

export async function disconnectWallet() {
  try {
    if (linkRef && sessionRef?.auth) {
      await linkRef.removeSession(APP_NAME, sessionRef.auth);
    }
  } catch (e) { /* still clear local session */ }
  linkRef = null;
  sessionRef = null;
  setState({
    status: 'idle', account: '', permission: '', error: '', restored: false,
  });
  return walletSnapshot();
}

export async function transactActions(actions) {
  if (!sessionRef || !state.account) {
    return { ok: false, error: 'Connect WebAuth first.' };
  }
  if (!browserOnline()) {
    return { ok: false, error: 'You appear to be offline.' };
  }
  try {
    const result = await sessionRef.transact({ actions }, { broadcast: true });
    const tx = result?.processed?.id || result?.transaction_id || '';
    return { ok: true, tx, result };
  } catch (err) {
    return { ok: false, error: friendlyError(err, 'Transaction cancelled.') };
  }
}

export function currentSession() {
  return sessionRef;
}
