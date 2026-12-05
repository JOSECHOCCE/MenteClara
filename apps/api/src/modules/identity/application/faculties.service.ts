import type { PublicFacultiesResponse } from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { CACHE_PORT, CachePort } from '../../../core/ports/cache.port';
import { IDENTITY_REPOSITORY_PORT, IdentityRepositoryPort } from './ports/identity-repository.port';

const FACULTIES_CACHE_KEY = 'public:faculties:v1';
const FACULTIES_CACHE_TTL_SECONDS = 3600;

@Injectable()
export class FacultiesService {
  constructor(
    @Inject(CACHE_PORT) private readonly cache: CachePort,
    @Inject(IDENTITY_REPOSITORY_PORT) private readonly repo: IdentityRepositoryPort,
  ) {}

  async getPublicFaculties(): Promise<PublicFacultiesResponse> {
    return this.cache.remember<PublicFacultiesResponse>(
      FACULTIES_CACHE_KEY,
      FACULTIES_CACHE_TTL_SECONDS,
      async () => ({
        faculties: await this.repo.findActiveFacultiesWithSchools(),
      }),
    );
  }
}
