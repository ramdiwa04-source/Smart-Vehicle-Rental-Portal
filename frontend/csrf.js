/**
 * VELORENT CSRF helper — transparently attaches X-XSRF-TOKEN to all
 * state-changing fetch() requests targeting the Spring Boot API (/api/...).
 * Works on both same-origin (localhost:8081) and VS Code Live Server (127.0.0.1:5500).
 */
(() => {
  if (window.__velorentCsrfInstalled) return;
  window.__velorentCsrfInstalled = true;

  const nativeFetch = window.fetch.bind(window);
  const API_ORIGIN = `${window.location.protocol}//${window.location.hostname || '127.0.0.1'}:8081`;
  const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  const CSRF_EXEMPT = ['/api/auth/csrf', '/api/bookings/quote', '/api/payments/razorpay/webhook'];

  let cachedToken = null;
  let cachedHeader = 'X-CSRF-TOKEN';
  let inflight = null;

  async function fetchCsrfToken(force = false) {
    if (cachedToken && !force) return { token: cachedToken, headerName: cachedHeader };
    if (inflight && !force) return inflight;
    inflight = nativeFetch(`${API_ORIGIN}/api/auth/csrf`, {
      method: 'GET',
      credentials: 'include'
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('CSRF token fetch failed');
        const data = await res.json();
        cachedToken = data.token;
        cachedHeader = data.headerName || 'X-CSRF-TOKEN';
        return { token: cachedToken, headerName: cachedHeader };
      })
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }

  function isApiStateChange(input, init) {
    const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (!STATE_CHANGING.has(method)) return false;
    if (!urlStr.includes('/api/')) return false;
    return !CSRF_EXEMPT.some((p) => urlStr.includes(p));
  }

  function isAuthTransition(input) {
    const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    return urlStr.includes('/api/auth/login')
      || urlStr.includes('/api/auth/admin/login')
      || urlStr.includes('/api/auth/owner/login')
      || urlStr.includes('/api/auth/otp/verify')
      || urlStr.includes('/api/auth/logout');
  }

  window.fetch = async function velorentFetch(input, init) {
    const options = init ? { ...init } : {};
    if (!isApiStateChange(input, options)) {
      return nativeFetch(input, options);
    }

    const { token, headerName } = await fetchCsrfToken(false);
    const headers = new Headers(options.headers || (input instanceof Request ? input.headers : undefined));
    if (!headers.has(headerName)) {
      headers.set(headerName, token);
    }
    options.headers = headers;
    if (!options.credentials) {
      options.credentials = 'include';
    }

    let res = await nativeFetch(input, options);

    // Retry once if the session/CSRF token rotated and server returned 403
    if (res.status === 403) {
      const fresh = await fetchCsrfToken(true).catch(() => null);
      if (fresh && fresh.token && fresh.token !== token) {
        headers.set(fresh.headerName, fresh.token);
        options.headers = headers;
        res = await nativeFetch(input, options);
      }
    }

    if (isAuthTransition(input)) {
      cachedToken = null;
      fetchCsrfToken(true).catch(() => {});
    }

    return res;
  };

  window.velorentCsrf = {
    getToken: (force = false) => fetchCsrfToken(force),
    clear: () => { cachedToken = null; }
  };
})();
