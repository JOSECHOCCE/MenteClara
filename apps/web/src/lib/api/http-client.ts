import { CsrfTokenResponseSchema, ErrorEnvelopeSchema } from '@campusmente/contracts';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function createHttpClient(options: { fetchImpl?: typeof fetch } = {}) {
  const request = options.fetchImpl ?? fetch;
  let csrfToken: string | null = null;

  async function parse(response: Response): Promise<unknown> {
    const body: unknown = await response.json();
    if (!response.ok) {
      const result = ErrorEnvelopeSchema.safeParse(body);
      throw new ApiClientError(
        response.status,
        result.success ? result.data.errorCode : 'INTERNAL_ERROR',
        result.success ? result.data.message : 'Request failed',
      );
    }
    return body;
  }

  async function getCsrf(): Promise<string> {
    if (!csrfToken) {
      csrfToken = CsrfTokenResponseSchema.parse(
        await parse(await request('/api/v1/auth/csrf', { credentials: 'include' })),
      ).csrfToken;
    }
    return csrfToken;
  }

  async function post(path: string, body?: unknown): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getCsrf();
      const response = await request(path, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-csrf-token': token },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      try {
        return await parse(response);
      } catch (error) {
        if (
          attempt === 0 &&
          error instanceof ApiClientError &&
          error.status === 403 &&
          error.errorCode === 'CSRF_INVALID'
        ) {
          csrfToken = null;
          continue;
        }
        throw error;
      }
    }
    throw new Error('Request failed');
  }
  return {
    async get(path: string) {
      return parse(await request(path, { credentials: 'include' }));
    },
    post,
    setCsrfToken(token: string) {
      csrfToken = token;
    },
  };
}
