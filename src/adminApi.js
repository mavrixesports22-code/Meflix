// Bound SDK promises as well as fetch: aborting fetch alone cannot time out
// persistence, token refresh, or Firebase sign-in.
export async function withDeadline(work, { timeout = 15000, signal } = {}) {
  const controller = new AbortController();
  const message = 'Connection timed out. Check your internet and try again.';
  if (signal?.aborted) throw new Error(message);
  let timer, cancel;
  const stopped = new Promise((_, reject) => {
    cancel = () => {
      controller.abort();
      reject(new Error(message));
    };
    signal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(cancel, timeout);
  });
  try {
    return await Promise.race([work(controller.signal), stopped]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function adminApi(action, body, auth, fetcher = fetch, { signal } = {}) {
  return withDeadline(async (requestSignal) => {
    const token = action === 'login' ? null : await auth?.currentUser?.getIdToken();
    if (requestSignal.aborted) throw new Error('Connection timed out. Try again.');
    if (action !== 'login' && !token) throw new Error('Enter your PIN to continue.');
    const response = await fetcher(`/api/admin/${action}`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:`Bearer ${token}`} : {}) },
      ...(body ? {body:JSON.stringify(body)} : {}), signal: requestSignal,
    });
    let data;
    try { data = await response.json(); }
    catch { throw new Error(response.ok ? 'Unexpected response format.' : `Server error (${response.status}). Please try again.`); }
    if (!response.ok) throw new Error(data?.error || 'Console request failed.');
    return data;
  }, { timeout: 12000, signal });
}

export async function verifyAdminSession(auth, fetcher, signal) {
  return withDeadline(async (requestSignal) => {
    const user = auth?.currentUser;
    if (!user || user.uid !== 'meflix-admin-console') throw new Error('Enter your admin PIN.');
    const result = await user.getIdTokenResult();
    if (requestSignal.aborted) throw new Error('Connection timed out. Try again.');
    if (result.claims.admin !== true) throw new Error('Administrator access is required.');
    await adminApi('session', null, auth, fetcher, { signal: requestSignal });
  }, { signal });
}
