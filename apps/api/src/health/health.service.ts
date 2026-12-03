import {
  HealthResponse,
  HealthResponseSchema,
  ProcessRole,
  ProcessRoleSchema,
} from '@campusmente/contracts';
import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  /** Devuelve el estado del proceso validado contra el contrato compartido. */
  getHealth(): HealthResponse {
    const rawRole = process.env['PROCESS_ROLE'] ?? 'all';
    const parsedRole = ProcessRoleSchema.safeParse(rawRole);
    const processRole: ProcessRole = parsedRole.success ? parsedRole.data : 'all';

    return HealthResponseSchema.parse({
      status: 'ok',
      service: 'menteclara-api',
      version: '2.0.0',
      processRole,
      timestamp: new Date().toISOString(),
    });
  }
}
