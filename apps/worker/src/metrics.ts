export const maxRetries = 1;

// Log only bounded categories and numbers. Never serialize requests, messages or errors.
export async function measureRequest(handle: () => Promise<Response>) {
  const start = Date.now();
  let status = 500;
  try {
    const response = await handle();
    status = response.status;
    return response;
  } finally {
    console.log({ event: 'api_request', status, duration_ms: Date.now() - start });
  }
}

export type Outcome = 'completed' | 'skipped' | 'ai_unavailable' | 'circuit_open' | 'failed';

export function measureAnalysis(start: number, attempt: number, outcome: Outcome) {
  const failed = outcome !== 'completed' && outcome !== 'skipped';
  console.log({
    event: 'analysis',
    outcome,
    attempt,
    duration_ms: Date.now() - start,
    retry: attempt > 1,
    retries_exhausted: failed && attempt > maxRetries,
  });
}
