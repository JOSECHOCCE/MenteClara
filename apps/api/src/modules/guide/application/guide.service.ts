import { randomUUID } from 'node:crypto';
import type {
  GuideStepItem,
  PublicGuideStatusResponse,
  PublicGuideStepsResponse,
  PutGuideStepsRequest,
  UpdateGuideStatusRequest,
  UploadGuideImageResponse,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import { CACHE_PORT, CachePort } from '../../../core/ports/cache.port';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import {
  PUBLIC_IMMUTABLE_CACHE_CONTROL,
  STORAGE_PORT,
  STORAGE_PREFIXES,
  StoragePort,
} from '../../../core/ports/storage.port';
import { GuideImageValidationError, inspectGuideImageBinary } from '../domain/guide-image.policy';
import { GUIDE_REPOSITORY_PORT, GuideRepositoryPort } from './ports/guide-repository.port';

export const GUIDE_STEPS_CACHE_KEY = 'guide:steps:v1';
export const GUIDE_STATUS_CACHE_KEY = 'guide:status:v1';
export const GUIDE_CACHE_PREFIX = 'guide:';
export const GUIDE_STEPS_TTL_SECONDS = 3600;
export const GUIDE_STATUS_TTL_SECONDS = 300;

@Injectable()
export class GuideService {
  constructor(
    @Inject(GUIDE_REPOSITORY_PORT) private readonly guideRepo: GuideRepositoryPort,
    @Inject(CACHE_PORT) private readonly cache: CachePort,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
  ) {}

  async getPublicSteps(): Promise<PublicGuideStepsResponse> {
    return this.cache.remember(GUIDE_STEPS_CACHE_KEY, GUIDE_STEPS_TTL_SECONDS, async () => {
      const steps = await this.guideRepo.findPublishedSteps();
      return {
        steps,
        cachedTtlSeconds: GUIDE_STEPS_TTL_SECONDS,
      };
    });
  }

  async getPublicStatus(): Promise<PublicGuideStatusResponse> {
    return this.cache.remember(GUIDE_STATUS_CACHE_KEY, GUIDE_STATUS_TTL_SECONDS, async () => {
      const status = await this.guideRepo.findServiceStatus();
      if (!status) {
        throw new DomainHttpException(
          404,
          'VALIDATION_ERROR',
          'Estado operativo de Bienestar Universitario UNSCH aún no configurado.',
        );
      }
      return status;
    });
  }

  async updateStatus(
    actorUserId: string,
    clientIp: string,
    dto: UpdateGuideStatusRequest,
  ): Promise<PublicGuideStatusResponse> {
    const ipHash = this.crypto.hmacSha256(clientIp, 'ip');
    const updated = await this.guideRepo.updateServiceStatus(actorUserId, ipHash, dto);
    await this.cache.delByPrefix(GUIDE_CACHE_PREFIX);
    return updated;
  }

  async putSteps(
    actorUserId: string,
    clientIp: string,
    dto: PutGuideStepsRequest,
  ): Promise<{ steps: GuideStepItem[] }> {
    const ipHash = this.crypto.hmacSha256(clientIp, 'ip');
    const steps = await this.guideRepo.replaceSteps(actorUserId, ipHash, dto.steps);
    await this.cache.delByPrefix(GUIDE_CACHE_PREFIX);
    return { steps };
  }

  async uploadStepImage(
    actorUserId: string,
    clientIp: string,
    fileBuffer: Buffer,
    declaredContentType?: string,
  ): Promise<UploadGuideImageResponse> {
    let inspected;
    try {
      inspected = inspectGuideImageBinary(fileBuffer, declaredContentType);
    } catch (error) {
      if (error instanceof GuideImageValidationError) {
        throw new DomainHttpException(400, 'VALIDATION_ERROR', error.message);
      }
      throw error;
    }

    const key = `${STORAGE_PREFIXES.PUBLIC_GUIDE}/steps/${randomUUID()}.${inspected.extension}`;
    let uploaded;
    try {
      uploaded = await this.storage.uploadPublicAsset({
        key,
        body: fileBuffer,
        contentType: inspected.mimeType,
        cacheControl: PUBLIC_IMMUTABLE_CACHE_CONTROL,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'ImageValidationError') {
        throw new DomainHttpException(400, 'VALIDATION_ERROR', error.message);
      }
      throw error;
    }

    const ipHash = this.crypto.hmacSha256(clientIp, 'ip');
    await this.guideRepo.appendImageUploadAudit(
      actorUserId,
      ipHash,
      uploaded.key,
      uploaded.contentType,
      uploaded.sizeBytes,
    );

    return {
      imageKey: uploaded.key,
      imageCdnUrl: uploaded.publicUrl,
      contentType: uploaded.contentType,
      sizeBytes: uploaded.sizeBytes,
      cacheControl: uploaded.cacheControl,
    };
  }
}
