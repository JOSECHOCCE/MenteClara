import type {
  GuideStepItem,
  PublicGuideStatusResponse,
  UpdateGuideStatusRequest,
  UpsertGuideStepInput,
} from '@campusmente/contracts';

/** Token hexagonal para persistencia de la Guía Visual UNSCH y su estado operativo. */
export const GUIDE_REPOSITORY_PORT = Symbol('GUIDE_REPOSITORY_PORT');

export interface GuideRepositoryPort {
  findPublishedSteps(): Promise<GuideStepItem[]>;
  findServiceStatus(): Promise<PublicGuideStatusResponse | null>;
  updateServiceStatus(
    actorUserId: string,
    ipHash: string,
    input: UpdateGuideStatusRequest,
  ): Promise<PublicGuideStatusResponse>;
  replaceSteps(
    actorUserId: string,
    ipHash: string,
    steps: UpsertGuideStepInput[],
  ): Promise<GuideStepItem[]>;
  appendImageUploadAudit(
    actorUserId: string,
    ipHash: string,
    imageKey: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<void>;
}
