import type { PublicFacultiesResponse } from '@campusmente/contracts';
import { Controller, Get, Inject } from '@nestjs/common';
import { FacultiesService } from '../application/faculties.service';

@Controller('api/v1/public/faculties')
export class PublicFacultiesController {
  constructor(@Inject(FacultiesService) private readonly facultiesService: FacultiesService) {}

  @Get()
  async listFaculties(): Promise<PublicFacultiesResponse> {
    return this.facultiesService.getPublicFaculties();
  }
}
