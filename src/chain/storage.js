// localStorage with an in-memory fallback so Node tests and private mode work.

const memory = new Map();

function hasLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' && localStorage != null;
  } catch (e) {
    return false;
  }
}

export function readStore(key) {
  if (hasLocalStorage()) {
    try { return localStorage.getItem(key); } catch (e) { /* private mode */ }
  }
  return memory.has(key) ? memory.get(key) : null;
}

export function writeStore(key, value) {
  const text = String(value);
  memory.set(key, text);
  if (hasLocalStorage()) {
    try { localStorage.setItem(key, text); } catch (e) { /* private mode */ }
  }
}

export function removeStore(key) {
  memory.delete(key);
  if (hasLocalStorage()) {
    try { localStorage.removeItem(key); } catch (e) { /* private mode */ }
  }
}

export function clearMemoryStore() {
  memory.clear();
}
