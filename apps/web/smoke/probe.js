export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/check') return new Response(null, { status: 404 });
    const [login, csrf] = await Promise.all([
      env.WEB.fetch('https://menteclara.world/login'),
      env.WEB.fetch('https://menteclara.world/api/v1/auth/csrf'),
    ]);
    const html = await login.text();
    const token = csrf.ok ? (await csrf.json()).csrfToken : null;
    const cookie = csrf.headers.get('set-cookie') ?? '';
    return Response.json({
      login: login.status,
      form: html.includes('Iniciar sesión') && html.includes('type="password"'),
      csrf: csrf.status,
      tokenPresent: typeof token === 'string' && token.length >= 16,
      cookieSecure:
        cookie.includes('mc_csrf_sid=') && /; Secure/i.test(cookie) && /; HttpOnly/i.test(cookie),
    });
  },
};
