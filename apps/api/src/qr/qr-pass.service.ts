import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  QrPassStatus,
  QrShareableField,
  QR_PREVIEW_EXPIRY_MINUTES,
  QR_PASS_DEFAULT_VALIDITY_DAYS,
  QrPassProjection,
  QrPassPreviewDto,
  QrPassDto,
  assertPreviewHasNoToken,
  assertProjectionDoesNotContainRawScoresOrAnswers,
  assertShareableFieldsSelection,
  computeProjectionHash,
  assertProjectionIntegrity,
  isQrPreviewExpired,
  isQrPassExpired,
} from "@campusmente/contracts";
import {
  CreateQrPassPreviewDto,
  createQrPassPreviewDtoSchema,
} from "./dto/qr-pass.dto.js";

export interface CreatePassCryptoPayload {
  tokenHash: string;
  ciphertext: string;
  keyId: string;
  nonce: string;
  tag: string;
}

/**
 * Servicio de modelado y gestión del ciclo de vida de Previsualizaciones y Pases QR (CM-QRP-001)
 * S2: FK/unique/checks y rollback reales; preview no tiene token; proyección persistida no reconstruida desde ficha actual.
 */
@Injectable()
export class QrPassService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  /**
   * Crea una previsualización voluntaria con proyección congelada e inmutable (DOC-22 §110, S2).
   */
  async createPreview(
    userId: string,
    input: CreateQrPassPreviewDto,
    projection: QrPassProjection,
    sourceRevisions: {
      preparationSheetRevision?: number;
      assessmentCompletedAt?: string;
    } = {},
  ): Promise<QrPassPreviewDto> {
    const validatedInput = createQrPassPreviewDtoSchema.parse(input);
    const validatedFields = assertShareableFieldsSelection(
      validatedInput.selectedFields,
    );

    // S2: Validación de no-contaminación de tokens ni secretos en previsualización
    assertPreviewHasNoToken(input as unknown as Record<string, unknown>);
    assertPreviewHasNoToken(projection as unknown as Record<string, unknown>);

    // S2 / RNF-SEC-03: Proyección no puede contener puntajes crudos ni respuestas diagnósticas
    assertProjectionDoesNotContainRawScoresOrAnswers(
      projection as unknown as Record<string, unknown>,
    );

    // Cálculo del hash SHA-256 determinista de la proyección
    const projectionHash = computeProjectionHash(projection);

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + QR_PREVIEW_EXPIRY_MINUTES * 60 * 1000,
    );

    const created = await this.prisma.qrPassPreview.create({
      data: {
        userId,
        selectedFields: validatedFields,
        sourcePreparationSheetId: validatedInput.preparationSheetId ?? null,
        sourcePreparationSheetRevision:
          sourceRevisions.preparationSheetRevision ?? null,
        sourceAssessmentId: validatedInput.assessmentId ?? null,
        consentVersion: validatedInput.consentVersion,
        projection: projection as any,
        projectionHash,
        expiresAt,
        consumedAt: null,
      },
    });

    return this.mapToPreviewDto(created);
  }

  /**
   * Consulta una previsualización propia con verificación de integridad y Anti-IDOR (S2).
   */
  async getPreview(userId: string, previewId: string): Promise<QrPassPreviewDto> {
    const preview = await this.prisma.qrPassPreview.findUnique({
      where: { id: previewId },
    });

    if (!preview) {
      throw new NotFoundException({
        code: "PREVIEW_NOT_FOUND",
        message: `La previsualización con ID ${previewId} no existe.`,
      });
    }

    if (preview.userId !== userId) {
      throw new ForbiddenException({
        code: "OWNERSHIP_VIOLATION_IDOR",
        message: "No tiene autorización para acceder a esta previsualización.",
      });
    }

    // S2: Verificar integridad de la proyección congelada persistida
    assertProjectionIntegrity(
      preview.projection as unknown as QrPassProjection,
      preview.projectionHash,
    );

    return this.mapToPreviewDto(preview);
  }

  /**
   * Emite un Pase QR transaccional a partir de una previsualización válida (S2, S5).
   * Garantía de atomicidad: si ocurre un fallo, rollback total (no pase parcial ni preview consumido).
   */
  async issuePassFromPreview(
    userId: string,
    previewId: string,
    cryptoPayload: CreatePassCryptoPayload,
    now: Date = new Date(),
  ): Promise<QrPassDto> {
    return await this.prisma.$transaction(async (tx) => {
      const preview = await tx.qrPassPreview.findUnique({
        where: { id: previewId },
      });

      if (!preview) {
        throw new NotFoundException({
          code: "PREVIEW_NOT_FOUND",
          message: `La previsualización con ID ${previewId} no existe.`,
        });
      }

      if (preview.userId !== userId) {
        throw new ForbiddenException({
          code: "OWNERSHIP_VIOLATION_IDOR",
          message: "No tiene autorización para emitir un pase desde esta previsualización.",
        });
      }

      // S5: Previsualización ya consumida no puede duplicar pases
      if (preview.consumedAt !== null) {
        throw new ConflictException({
          code: "PREVIEW_ALREADY_CONSUMED",
          message: "Esta previsualización ya fue consumida y no puede generar otro pase.",
        });
      }

      // S5 / S6: Previsualización expirada rechaza emisión (now >= expiresAt)
      if (isQrPreviewExpired(preview.expiresAt, now)) {
        throw new ConflictException({
          code: "PREVIEW_EXPIRED",
          message: "La previsualización ha caducado (límite 10 minutos). Genere una nueva.",
        });
      }

      // Verificar integridad inmutable de la proyección congelada
      assertProjectionIntegrity(
        preview.projection as unknown as QrPassProjection,
        preview.projectionHash,
      );

      // 1. Marcar previsualización como consumida
      await tx.qrPassPreview.update({
        where: { id: previewId },
        data: { consumedAt: now },
      });

      // 2. Calcular vigencia del pase (7 días)
      const expiresAt = new Date(
        now.getTime() + QR_PASS_DEFAULT_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
      );

      // 3. Crear el pase QR persistido
      const pass = await tx.qrPass.create({
        data: {
          userId,
          previewId,
          policyVersion: "1.0",
          status: QrPassStatus.ACTIVE,
          tokenHash: cryptoPayload.tokenHash,
          ciphertext: cryptoPayload.ciphertext,
          keyId: cryptoPayload.keyId,
          nonce: cryptoPayload.nonce,
          tag: cryptoPayload.tag,
          issuedAt: now,
          expiresAt,
        },
      });

      return this.mapToPassDto(pass);
    });
  }

  /**
   * Consulta detalle de un pase propio con verificación Anti-IDOR y sin exponer secretos criptográficos (S2, S8).
   */
  async getPass(userId: string, passId: string, now: Date = new Date()): Promise<QrPassDto> {
    const pass = await this.prisma.qrPass.findUnique({
      where: { id: passId },
    });

    if (!pass) {
      throw new NotFoundException({
        code: "QR_PASS_NOT_FOUND",
        message: `El pase QR con ID ${passId} no existe.`,
      });
    }

    if (pass.userId !== userId) {
      throw new ForbiddenException({
        code: "OWNERSHIP_VIOLATION_IDOR",
        message: "No tiene autorización para consultar este pase QR.",
      });
    }

    // Comprobar expiración dinámica si está activo o consultado
    let currentStatus = pass.status as QrPassStatus;
    if (
      (currentStatus === QrPassStatus.ACTIVE ||
        currentStatus === QrPassStatus.CONSULTED) &&
      isQrPassExpired(pass.expiresAt, now)
    ) {
      currentStatus = QrPassStatus.EXPIRED;
    }

    return this.mapToPassDto({ ...pass, status: currentStatus });
  }

  // ----------------------------------------------------------------------------
  // Mapeadores Privados
  // ----------------------------------------------------------------------------

  private mapToPreviewDto(entity: any): QrPassPreviewDto {
    const dto: QrPassPreviewDto = {
      id: entity.id,
      userId: entity.userId,
      selectedFields: entity.selectedFields as QrShareableField[],
      sourceRefs: {
        preparationSheetId: entity.sourcePreparationSheetId ?? undefined,
        assessmentId: entity.sourceAssessmentId ?? undefined,
      },
      sourceRevisions: {
        preparationSheetRevision:
          entity.sourcePreparationSheetRevision ?? undefined,
      },
      consentVersion: entity.consentVersion,
      projection: entity.projection as QrPassProjection,
      projectionHash: entity.projectionHash,
      expiresAt: entity.expiresAt,
      consumedAt: entity.consumedAt,
      createdAt: entity.createdAt,
    };

    // Asegurar que nunca se filtre token en el DTO de salida
    assertPreviewHasNoToken(dto as unknown as Record<string, unknown>);
    return dto;
  }

  private mapToPassDto(entity: any): QrPassDto {
    return {
      id: entity.id,
      userId: entity.userId,
      previewId: entity.previewId,
      policyVersion: entity.policyVersion,
      status: entity.status as QrPassStatus,
      boundProfessionalId: entity.boundProfessionalId ?? null,
      consultedAt: entity.consultedAt ?? null,
      attendedAt: entity.attendedAt ?? null,
      revokedAt: entity.revokedAt ?? null,
      issuedAt: entity.issuedAt,
      expiresAt: entity.expiresAt,
      createdAt: entity.createdAt,
    };
  }
}
