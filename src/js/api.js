let sessionPromise = null;
let cachedUser = undefined;

export function escapeHtml(source = '') {
  return String(source).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

export function safeUrl(raw = '') {
  const url = String(raw || '').trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : null;
}

export function avatarUrl(user) {
  if (user?.avatar_url) return user.avatar_url;
  const name = user?.display_name || user?.username || user?.name || '?';
  const initials = name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?';
  const hue = [...name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 58% 34%)"/><stop offset="1" stop-color="hsl(${(hue + 44) % 360} 58% 20%)"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="41" font-family="Inter,Arial,sans-serif" font-size="23" font-weight="700" fill="#ffffff" text-anchor="middle">${escapeHtml(initials)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function plural(n, one, few, many) {
  const abs = Math.abs(Number(n) || 0);
  const m10 = abs % 10;
  const m100 = abs % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

export function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function formatRelativeDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'только что';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} мин. назад`;

  const pad = (n) => String(n).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const startOfDay = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);

  if (dayDiff === 0) return `Сегодня, в ${time}`;
  if (dayDiff === 1) return `Вчера, в ${time}`;
  return `${formatShortDate(iso)} в ${time}`;
}

export function stripBBCode(text = '') {
  return String(text)
    .replace(/\[\/?[a-z]+(?:=[^\]]*)?\]|\[\*\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function requireAuthOrPrompt(action = '') {
  if (cachedUser) return true;
  document.dispatchEvent(new CustomEvent('auth:required', { detail: { action } }));
  return false;
}

export async function apiFetch(url, options = {}) {
  const { body, headers = {}, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const finalHeaders = { ...headers };
  let finalBody = body;

  if (body !== undefined && !isFormData && typeof body !== 'string') {
    finalHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: finalHeaders,
    body: finalBody,
    ...rest,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Ошибка запроса (${res.status})`);
    err.status = res.status;
    err.field = data?.field || '';
    if (res.status === 401 && cachedUser) {
      setSessionUser(null);
    }
    throw err;
  }

  return data;
}

export async function getSessionUser({ force = false } = {}) {
  if (!force && cachedUser !== undefined) return cachedUser;
  if (!force && sessionPromise) return sessionPromise;

  sessionPromise = fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      return data?.user || null;
    })
    .catch(() => null)
    .then((user) => {
      cachedUser = user;
      sessionPromise = null;
      return user;
    });

  return sessionPromise;
}

export function setSessionUser(user) {
  cachedUser = user || null;
  sessionPromise = null;
  document.dispatchEvent(new CustomEvent('auth:changed', { detail: { user: cachedUser } }));
}

export async function logout() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch { /* ignore */ }
  setSessionUser(null);
}
