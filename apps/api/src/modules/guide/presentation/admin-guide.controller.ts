import {
  type GuideStepItem,
  type PublicGuideStatusResponse,
  PutGuideStepsRequestSchema,
  UpdateGuideStatusRequestSchema,
  type UploadGuideImageResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import { MAX_IMAGE_UPLOAD_BYTES } from '../../../core/ports/storage.port';
import { CurrentSession, Roles } from '../../identity/presentation/auth.decorators';
import { CsrfGuard } from '../../identity/presentation/guards/csrf.guard';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { resolveClientIp } from '../../identity/presentation/http-context.helper';
import { GuideService } from '../application/guide.service';

interface UploadedImagePayload {
  buffer?: Buffer;
  mimetype?: string;
}

@Controller('api/v1/admin/guide')
@UseGuards(SessionGuard, CsrfGuard, RolesGuard)
@Roles('ADMIN')
export class AdminGuideController {
  constructor(@Inject(GuideService) private readonly guideService: GuideService) {}

  @Put('status')
  @HttpCode(HttpStatus.OK)
  async updateStatus(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<PublicGuideStatusResponse> {
    const dto = UpdateGuideStatusRequestSchema.parse(body);
    return this.guideService.updateStatus(session.userId, resolveClientIp(req), dto);
  }

  @Put('steps')
  @HttpCode(HttpStatus.OK)
  async putSteps(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<{ steps: GuideStepItem[] }> {
    const dto = PutGuideStepsRequestSchema.parse(body);
    return this.guideService.putSteps(session.userId, resolveClientIp(req), dto);
  }

  @Post('upload-image')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_UPLOAD_BYTES },
    }),
  )
  async uploadImage(
    @CurrentSession() session: ActiveSessionRecord,
    @UploadedFile() file: UploadedImagePayload | undefined,
    @Req() req: Request,
  ): Promise<UploadGuideImageResponse> {
    if (!file || !file.buffer || file.buffer.byteLength === 0) {
      throw new DomainHttpException(
        400,
        'VALIDATION_ERROR',
        'Debes adjuntar una imagen PNG, JPEG o WebP válida en el campo "file".',
      );
    }

    return this.guideService.uploadStepImage(
      session.userId,
      resolveClientIp(req),
      file.buffer,
      file.mimetype,
    );
  }
}
