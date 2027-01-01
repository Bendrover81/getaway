// ---------------------------------------------------------------------------
// chain/config.js  -  Every XPR Network / GETAWAY token setting lives here.
//
// Swap in the minted token contract and the dedicated pot account by editing
// this one file. Gameplay, visuals, and audio do not read these values.
//
// The community pot should live on its own dedicated XPR account, separate
// from the creator's personal wallet (do not point POT_ACCOUNT at bendrover).
// ---------------------------------------------------------------------------

/** `'mainnet'` or `'testnet'`. Wallet login and table reads follow this switch. */
export const NETWORK = 'mainnet';

export const NETWORKS = {
  mainnet: {
    chainId: '384da888112027f0321850a169f737c33e53b388aad48b5adace4bab97f437e0',
    endpoints: [
      'https://proton.greymass.com',
      'https://proton.eosusa.io',
    ],
  },
  testnet: {
    chainId: '71ee83bcf52142d61019d95f9cc5427ba6a0d7ff8accd9e2088ae2abeaf3d3dd',
    endpoints: [
      'https://testnet.protonchain.com',
      'https://tn1.protonnz.com',
      'https://test.proton.eosusa.io',
    ],
  },
};

/**
 * Dedicated pot contract account. Placeholder until the account is created.
 * Keep this separate from any personal wallet.
 */
export const POT_ACCOUNT = 'getawaypot';

/**
 * Token contract that issues GETAWAY.
 * TBD_UNTIL_MINT — replace `'simpletoken'` with the real contract after mint.
 */
export const TOKEN_CONTRACT = 'simpletoken'; // TBD_UNTIL_MINT

export const TOKEN_SYMBOL = 'GETAWAY';
export const TOKEN_PRECISION = 4;

/**
 * Paid pot runs stay off until the real token and pot contract are deployed.
 * WebAuth login, the 18+ gate, dry-run submission, and testnet table reads
 * still work while this is false.
 */
export const PAID_RUNS_ENABLED = false;

export const PRACTICE_BADGE = 'Practice Mode — Paid pot launches once GETAWAY is live';

/**
 * Split of each paid entry, in percent.
 * 95% goes to this week's community pot, 5% rolls to next week, 0% creator take.
 * `burn` is reserved for a later slice of entry fees. Keep it 0 until the
 * live numbers are chosen; weeklyPot + rollover + devFee + burn must stay 100.
 */
export const POT_SPLIT = {
  weeklyPot: 95,
  rollover: 5,
  devFee: 0,
  burn: 0,
};

/** Placeholder entry amount until the live token exists. Integer token units. */
export const ENTRY_FEE_UNITS = 10000; // 1.0000 GETAWAY

/**
 * Share of the weekly pot sent to each verified rank at settleweek, in percent.
 * Must sum to 100 so the allocated pot is fully assigned.
 */
export const PAYOUT_SHARES = [40, 20, 12, 8, 5, 4, 3, 3, 3, 2];

export const APP_NAME = 'GETAWAY';
export const WALLET_TYPES = ['webauth'];

export const STORAGE = {
  ageGatePrefix: 'getaway.age18.',
  lastSubmit: 'getaway.lastSubmit',
};

export function activeNetwork() {
  return NETWORKS[NETWORK] || NETWORKS.mainnet;
}

export function rpcEndpoints() {
  return activeNetwork().endpoints.slice();
}

export function chainId() {
  return activeNetwork().chainId;
}

export function tokenAsset(units) {
  const n = Math.max(0, Math.floor(Number(units) || 0));
  const scale = 10 ** TOKEN_PRECISION;
  const whole = Math.floor(n / scale);
  const frac = String(n % scale).padStart(TOKEN_PRECISION, '0');
  return `${whole}.${frac} ${TOKEN_SYMBOL}`;
}

export function parseAssetUnits(quantity) {
  const text = String(quantity || '').trim();
  const match = text.match(/^(-?)(\d+)(?:\.(\d+))?\s+([A-Z]+)$/);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const whole = match[2];
  const frac = match[3] || '';
  const symbol = match[4];
  if (frac.length > TOKEN_PRECISION) return null;
  const padded = (frac + '0'.repeat(TOKEN_PRECISION)).slice(0, TOKEN_PRECISION);
  const units = Number(whole) * (10 ** TOKEN_PRECISION) + Number(padded);
  if (!Number.isFinite(units)) return null;
  return { units: sign * units, symbol, precision: TOKEN_PRECISION };
}

export function paidRunsLive() {
  return !!PAID_RUNS_ENABLED;
}
