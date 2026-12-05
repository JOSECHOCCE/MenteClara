import {
  CreateScreeningRequestSchema,
  ListScreeningsQuerySchema,
  type CreateScreeningResponse,
  type CrisisAckResponse,
  type ListScreeningsResponse,
  type ScreeningDetailResponse,
  type ScreeningSseEvent,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import {
  ClinicalResource,
  CurrentSession,
  Roles,
} from '../../identity/presentation/auth.decorators';
import { ClinicalPrivacyGuard } from '../../identity/presentation/guards/clinical-privacy.guard';
import { CsrfGuard } from '../../identity/presentation/guards/csrf.guard';
import { RequireActiveConsentGuard } from '../../identity/presentation/guards/require-active-consent.guard';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { resolveClientIp } from '../../identity/presentation/http-context.helper';
import {
  SCREENING_EVENTS_PORT,
  ScreeningEventsPort,
} from '../application/ports/screening-events.port';
import { ScreeningService } from '../application/screening.service';

const ScreeningIdParamSchema = z.string().uuid('El identificador del tamizaje debe ser un UUID.');
const SSE_HEARTBEAT_INTERVAL_MS = 15_000;
const SSE_MAX_DURATION_MS = 60_000;

@Controller('api/v1/screenings')
@ClinicalResource('SCREENING')
@UseGuards(SessionGuard, ClinicalPrivacyGuard, RolesGuard)
@Roles('STUDENT')
export class ScreeningsController {
  constructor(
    @Inject(ScreeningService) private readonly screeningService: ScreeningService,
    @Inject(SCREENING_EVENTS_PORT) private readonly screeningEvents: ScreeningEventsPort,
  ) {}

  @Post()
  @UseGuards(CsrfGuard, RequireActiveConsentGuard)
  @HttpCode(HttpStatus.CREATED)
  async createScreening(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<CreateScreeningResponse> {
    const dto = CreateScreeningRequestSchema.parse(body);
    return this.screeningService.createScreening(session.userId, dto, resolveClientIp(req));
  }

  @Get()
  async listScreenings(
    @CurrentSession() session: ActiveSessionRecord,
    @Query() query: Record<string, unknown>,
  ): Promise<ListScreeningsResponse> {
    const { page, limit } = ListScreeningsQuerySchema.parse(query);
    return this.screeningService.listStudentScreenings(session.userId, page, limit);
  }

  @Get(':id')
  async getScreeningDetail(
    @CurrentSession() session: ActiveSessionRecord,
    @Param('id') rawId: string,
  ): Promise<ScreeningDetailResponse> {
    const screeningId = ScreeningIdParamSchema.parse(rawId);
    return this.screeningService.getStudentScreeningDetail(session.userId, screeningId);
  }

  @Post(':id/crisis-ack')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async acknowledgeCrisis(
    @CurrentSession() session: ActiveSessionRecord,
    @Param('id') rawId: string,
    @Req() req: Request,
  ): Promise<CrisisAckResponse> {
    const screeningId = ScreeningIdParamSchema.parse(rawId);
    return this.screeningService.acknowledgeCrisis(
      session.userId,
      screeningId,
      resolveClientIp(req),
    );
  }

  @Get(':id/stream')
  async streamScreeningAnalysis(
    @CurrentSession() session: ActiveSessionRecord,
    @Param('id') rawId: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const screeningId = ScreeningIdParamSchema.parse(rawId);
    const initialTerminal = await this.screeningService.resolveTerminalStreamEvent(
      session.userId,
      screeningId,
    );

    res.status(HttpStatus.OK);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const writeEvent = (eventName: string, payload: unknown): void => {
      if (!res.writableEnded) {
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
      }
    };

    if (initialTerminal) {
      writeEvent(initialTerminal.event, initialTerminal);
      res.end();
      return;
    }

    let closed = false;
    let unsubscribe: (() => Promise<void>) | null = null;
    let heartbeatTimer: NodeJS.Timeout | null = null;
    let maxDurationTimer: NodeJS.Timeout | null = null;

    const cleanup = async (): Promise<void> => {
      if (closed) {
        return;
      }
      closed = true;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (maxDurationTimer) clearTimeout(maxDurationTimer);
      if (unsubscribe) {
        const fn = unsubscribe;
        unsubscribe = null;
        await fn().catch(() => undefined);
      }
      if (!res.writableEnded) {
        res.end();
      }
    };

    const deliverTerminalEvent = (payload: ScreeningSseEvent): void => {
      if (closed) {
        return;
      }
      writeEvent(payload.event, payload);
      void cleanup();
    };

    req.on('close', () => {
      void cleanup();
    });

    const subCleanup = await this.screeningEvents.subscribeScreeningEvents(
      screeningId,
      deliverTerminalEvent,
    );
    if (closed) {
      await subCleanup().catch(() => undefined);
      return;
    }
    unsubscribe = subCleanup;

    // Revisa nuevamente mc:sse:state:{id} tras suscribirse para eliminar cualquier carrera Pub/Sub.
    const postSubscribeTerminal = await this.screeningEvents.getLastScreeningEvent(screeningId);
    if (closed) {
      return;
    }
    if (postSubscribeTerminal) {
      deliverTerminalEvent(postSubscribeTerminal);
      return;
    }

    writeEvent('stream.connected', {
      screeningId,
      status: 'PROCESSING',
      connectedAt: new Date().toISOString(),
    });

    heartbeatTimer = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, SSE_HEARTBEAT_INTERVAL_MS);

    maxDurationTimer = setTimeout(() => {
      void cleanup();
    }, SSE_MAX_DURATION_MS);
  }
}
