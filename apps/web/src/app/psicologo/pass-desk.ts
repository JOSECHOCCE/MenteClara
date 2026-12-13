import {
  AttendContextPassResponseSchema,
  ResolveContextPassRequestSchema,
  ResolveContextPassResponseSchema,
  type ContextPassClinicalSnapshot,
  type ResolveContextPassRequest,
} from '@campusmente/contracts';
import type { createHttpClient } from '../../lib/api/http-client';

const base = '/api/v1/psychologist/passes/';

export function createPassDesk(http: Pick<ReturnType<typeof createHttpClient>, 'post'>) {
  return {
    async open(input: ResolveContextPassRequest) {
      const body = ResolveContextPassRequestSchema.parse(input);
      if (body.shortCode) body.shortCode = body.shortCode.toUpperCase();
      return ResolveContextPassResponseSchema.parse(await http.post(base + 'resolve', body));
    },
    async finish(id: string) {
      return AttendContextPassResponseSchema.parse(await http.post(base + id + '/attend'));
    },
  };
}

export function hasAlert(
  snapshot: Pick<ContextPassClinicalSnapshot, 'crisisDetected' | 'overallRiskLevel'>,
) {
  return snapshot.crisisDetected || snapshot.overallRiskLevel === 'CRISIS';
}
