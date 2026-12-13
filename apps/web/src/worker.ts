import vinextHandler from 'vinext/server/fetch-handler';

interface WebEnv {
  API: { fetch(request: Request): Promise<Response> };
}

/** Same-origin gateway: /api/v1/* goes to the private API Worker, everything else to the app. */
export default {
  async fetch(request: Request, env: WebEnv, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname === 'menteclara.world' && url.protocol === 'http:') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 308);
    }
    const { pathname } = url;
    if (pathname === '/api/v1' || pathname.startsWith('/api/v1/')) {
      return env.API.fetch(request);
    }
    return (
      vinextHandler as { fetch(request: Request, env: WebEnv, ctx: unknown): Promise<Response> }
    ).fetch(request, env, ctx);
  },
};
