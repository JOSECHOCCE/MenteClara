import {
  AcceptConsentRequestSchema,
  CurrentConsentResponseSchema,
  type AcceptConsentRequest,
} from '@campusmente/contracts';
import type { createHttpClient } from './http-client';

export function createConsentApi(http: ReturnType<typeof createHttpClient>) {
  return {
    async current() {
      return CurrentConsentResponseSchema.parse(await http.get('/api/v1/consents/current'));
    },
    async accept(input: AcceptConsentRequest) {
      return CurrentConsentResponseSchema.parse(
        await http.post('/api/v1/consents/accept', AcceptConsentRequestSchema.parse(input)),
      );
    },
  };
}
