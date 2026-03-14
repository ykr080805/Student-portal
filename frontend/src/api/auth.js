const BASE = '/api/auth';
let accessToken = null;

export const setAccessToken   = (t) => { accessToken = t; };
export const getAccessToken   = ()  => accessToken;
export const clearAccessToken = ()  => { accessToken = null; };

async function request(path, options = {}, retry = true) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
    credentials: 'include',
    ...options,
  });

  if (res.status === 401 && retry) {
    const ok = await refreshToken();
    if (ok) return request(path, options, false);
  }

  const data = await res.json();
  if (!res.ok) throw data;
  return data;
}

export async function apiRegister(body) {
  return request('/register', { method:'POST', body:JSON.stringify(body) }, false);
}

export async function apiLogin(body) {
  const data = await request('/login', { method:'POST', body:JSON.stringify(body) }, false);
  if (data.accessToken) setAccessToken(data.accessToken);
  return data;
}

export async function refreshToken() {
  try {
    const res  = await fetch(`${BASE}/refresh`, { method:'POST', credentials:'include' });
    if (!res.ok) return false;
    const json = await res.json();
    if (json.accessToken) { setAccessToken(json.accessToken); return true; }
    return false;
  } catch { return false; }
}

export async function apiLogout() {
  await request('/logout', { method:'POST' }, false);
  clearAccessToken();
}

export async function apiGetMe()                        { return request('/me'); }
export async function apiForgotPassword(body)           { return request('/forgot-password',  { method:'POST', body:JSON.stringify(body) }, false); }
export async function apiResetPassword(body)            { return request('/reset-password',   { method:'POST', body:JSON.stringify(body) }, false); }
export async function apiChangePassword(body)           { return request('/change-password',  { method:'POST', body:JSON.stringify(body) }); }
export async function apiUpdateProfile(body)            { return request('/profile',          { method:'PUT',  body:JSON.stringify(body) }); }