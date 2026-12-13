import {
  AuthenticatedUserSchema,
  CheckinTrendsResponseSchema,
  ListScreeningsResponseSchema,
  PublicGuideStatusResponseSchema,
  PublicGuideStepsResponseSchema,
  UpsertDailyCheckinRequestSchema,
  UpsertDailyCheckinResponseSchema,
  type UpsertDailyCheckinRequest,
} from '@campusmente/contracts';
import type { createHttpClient } from './http-client';

export function createStudentHomeApi(http: ReturnType<typeof createHttpClient>) {
  return {
    async me() {
      return AuthenticatedUserSchema.parse(await http.get('/api/v1/auth/me'));
    },
    async trends(period: '7d' | '30d' = '7d') {
      return CheckinTrendsResponseSchema.parse(
        await http.get('/api/v1/checkins/trends?window=' + period),
      );
    },
    async screenings(page = 1) {
      return ListScreeningsResponseSchema.parse(
        await http.get('/api/v1/screenings?page=' + page + '&limit=5'),
      );
    },
    async saveCheckin(input: UpsertDailyCheckinRequest) {
      const payload = UpsertDailyCheckinRequestSchema.parse(input);
      return UpsertDailyCheckinResponseSchema.parse(await http.post('/api/v1/checkins', payload));
    },
    async guide() {
      const [status, steps] = await Promise.all([
        http.get('/api/v1/public/guide/status'),
        http.get('/api/v1/public/guide/steps'),
      ]);
      return {
        status: PublicGuideStatusResponseSchema.parse(status),
        steps: PublicGuideStepsResponseSchema.parse(steps),
      };
    },
  };
}
