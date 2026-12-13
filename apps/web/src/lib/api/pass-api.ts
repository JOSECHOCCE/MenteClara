import {
  ActiveContextPassResponseSchema,
  IssueContextPassRequestSchema,
  IssueContextPassResponseSchema,
  RevokeContextPassResponseSchema,
} from '@campusmente/contracts';
import type { createHttpClient } from './http-client';

export function createPassApi(http: ReturnType<typeof createHttpClient>) {
  const path = '/api/v1/context-passes';
  return {
    async latest() {
      return ActiveContextPassResponseSchema.parse(await http.get(path + '/active')).pass;
    },
    async issue(screeningId: string) {
      const input = IssueContextPassRequestSchema.parse({ screeningId });
      return IssueContextPassResponseSchema.parse(await http.post(path, input));
    },
    async revoke(id: string) {
      return RevokeContextPassResponseSchema.parse(
        await http.post(path + '/' + encodeURIComponent(id) + '/revoke'),
      );
    },
  };
}
