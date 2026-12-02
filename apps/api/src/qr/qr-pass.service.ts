import {
  Injectable,
  Inject,
  Optional,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  GoneException,
} from "@nestjs/common";
import QRCode from "qrcode";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  QrPassStatus,
  QrShareableField,
  QR_PREVIEW_EXPIRY_MINUTES,
  QR_PASS_DEFAULT_VALIDITY_DAYS,
  QrPassProjection,
  QrPassPreviewDto,
  QrPassDto,
  QrPassDetailDto,
  QrPassListItemDto,
  QrPassListResponseDto,
  QrPreviewPolicyNotice,
  assertPreviewHasNoToken,
  assertProjectionDoesNotContainRawScoresOrAnswers,
  assertShareableFieldsSelection,
  computeProjectionHash,
  assertProjectionIntegrity,
  assertPreviewNotStale,
  buildProjectionFromSources,
  getQrPreviewPolicyNotice,
  isQrPreviewExpired,
  resolveQrPassStatus,
  assertPassUsable,
  assertCanRevokeQrPass,
  assertPassHasNoSecretMaterial,
  RevokeQrPassResponseDto,
  AuditAction,
  AuditOutcome,
  UserRole,
} from "@campusmente/contracts";
import {
  CreateQrPassPreviewDto,
  createQrPassPreviewDtoSchema,
  ConfirmQrPassDto,
  confirmQrPassDtoSchema,
  RevokeQrPassDto,
  revokeQrPassDtoSchema,
  ListQrPassesQueryDto,
} from "./dto/qr-pass.dto.js";
import { QrCryptoService } from "./qr-crypto.service.js";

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
    @Inject(QrCryptoService) private readonly qrCryptoService: QrCryptoService,
    @Optional()
    @Inject(AuditService)
    private readonly auditService?: AuditService,
  ) {}

  /**
   * Confirma la previsualización y emite el Pase QR transaccional con expiración y hash (CM-QRP-004 / S5).
   * Preview vieja 409 y consumida no duplicada; rollback no deja pase parcial; reintento no reinicia expiración.
   */
  async confirmPass(
    userId: string,
    input: ConfirmQrPassDto,
    now: Date = new Date(),
  ): Promise<QrPassDto & { qrToken: string; idempotentReplay?: boolean }> {
    const validated = confirmQrPassDtoSchema.parse(input);

    // 1. Consultar preview inicial
    const existingPreview = await this.prisma.qrPassPreview.findUnique({
      where: { id: validated.previewId },
    });

    if (!existingPreview) {
      throw new NotFoundException({
        code: "PREVIEW_NOT_FOUND",
        message: `La previsualización con ID ${validated.previewId} no existe.`,
      });
    }

    if (existingPreview.userId !== userId) {
      throw new ForbiddenException({
        code: "OWNERSHIP_VIOLATION_IDOR",
        message: "No tiene autorización para confirmar esta previsualización.",
      });
    }

    // 2. Verificar reintento idempotente si ya fue consumida (S5: consumida no duplicada; reintento no reinicia expiración)
    if (existingPreview.consumedAt !== null) {
      const existingPass = await this.prisma.qrPass.findUnique({
        where: { previewId: validated.previewId },
      });

      if (existingPass) {
        if (existingPass.userId !== userId) {
          throw new ForbiddenException({
            code: "OWNERSHIP_VIOLATION_IDOR",
            message: "No tiene autorización para acceder a este pase.",
          });
        }

        // Descifrar el token almacenado con AES-256-GCM para el estudiante
        const recoveredToken = this.qrCryptoService.decryptToken({
          ciphertext: existingPass.ciphertext,
          keyId: existingPass.keyId,
          nonce: existingPass.nonce,
          tag: existingPass.tag,
        });

        const passDto = this.mapToPassDto(existingPass);
        // S5: El reintento conserva la expiración original del pase (no reinicia expiración)
        return {
          ...passDto,
          qrToken: recoveredToken,
          idempotentReplay: true,
        };
      }

      // Si fue consumida pero no existe pase (estado anómalo)
      throw new ConflictException({
        code: "PREVIEW_ALREADY_CONSUMED",
        message:
          "Esta previsualización ya fue consumida y no puede generar otro pase.",
      });
    }

    // 3. Validar si la preview es vieja (S5: preview vieja 409)
    let currentSheetRevision: number | null = null;
    if (existingPreview.sourcePreparationSheetId) {
      const currentSheet = await this.prisma.preparationSheet.findUnique({
        where: { id: existingPreview.sourcePreparationSheetId },
      });
      currentSheetRevision = currentSheet?.revision ?? null;
    }

    try {
      assertPreviewNotStale(existingPreview, currentSheetRevision, now);
    } catch (err: any) {
      if (err.message?.includes("PREVIEW_EXPIRED")) {
        throw new ConflictException({
          code: "PREVIEW_EXPIRED",
          message:
            "La previsualización ha caducado (límite 10 minutos). Genere una nueva.",
        });
      }
      throw new ConflictException({
        code: "PREVIEW_STALE",
        message:
          "La ficha de preparación fue modificada tras generar esta vista previa. Genere una nueva previsualización.",
      });
    }

    // 4. Validar integridad de la proyección congelada
    assertProjectionIntegrity(
      existingPreview.projection as unknown as QrPassProjection,
      existingPreview.projectionHash,
    );

    // 5. Generar token opaco y cifrarlo con AES-256-GCM
    const { token, tokenHash } = this.qrCryptoService.generateToken();
    const cryptoPayload = this.qrCryptoService.encryptToken(token);

    // 6. Transacción interactiva atómica con rollback real
    const pass = await this.prisma.$transaction(async (tx) => {
      // Re-verificar dentro de la transacción para evitar race conditions
      const lockedPreview = await tx.qrPassPreview.findUnique({
        where: { id: validated.previewId },
      });

      if (!lockedPreview || lockedPreview.consumedAt !== null) {
        throw new ConflictException({
          code: "PREVIEW_ALREADY_CONSUMED",
          message: "La previsualización ya fue consumida.",
        });
      }

      // a) Marcar consumida
      await tx.qrPassPreview.update({
        where: { id: validated.previewId },
        data: { consumedAt: now },
      });

      // b) Calcular expiración estricta de 7 días (10080 minutos)
      const expiresAt = new Date(
        now.getTime() + QR_PASS_DEFAULT_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
      );

      // c) Crear el pase QR
      const createdPass = await tx.qrPass.create({
        data: {
          userId,
          previewId: validated.previewId,
          policyVersion: "1.0",
          status: QrPassStatus.ACTIVE,
          tokenHash,
          ciphertext: cryptoPayload.ciphertext,
          keyId: cryptoPayload.keyId,
          nonce: cryptoPayload.nonce,
          tag: cryptoPayload.tag,
          issuedAt: now,
          expiresAt,
        },
      });

      return createdPass;
    });

    const passDto = this.mapToPassDto(pass);
    return {
      ...passDto,
      qrToken: token,
      idempotentReplay: false,
    };
  }

  /**
   * Genera una previsualización voluntaria resolviendo los campos autorizados desde sus fuentes legítimas (CM-QRP-002 / S3).
   * RF-QR-02, RF-QR-03, HU-QR-03, DOC-22 §121.
   */
  async generatePreviewFromSources(
    userId: string,
    input: CreateQrPassPreviewDto,
  ): Promise<QrPassPreviewDto & { policyNotice: QrPreviewPolicyNotice }> {
    const validatedInput = createQrPassPreviewDtoSchema.parse(input);
    const validatedFields = assertShareableFieldsSelection(
      validatedInput.selectedFields,
    );

    let preparationSheetRecord: any = null;
    let assessmentRecord: any = null;

    // 1. Resolver ficha si se especifica
    if (validatedInput.preparationSheetId) {
      preparationSheetRecord = await this.prisma.preparationSheet.findUnique({
        where: { id: validatedInput.preparationSheetId },
      });

      if (!preparationSheetRecord) {
        throw new NotFoundException({
          code: "PREPARATION_SHEET_NOT_FOUND",
          message: `La ficha de preparación con ID ${validatedInput.preparationSheetId} no existe.`,
        });
      }

      if (preparationSheetRecord.userId !== userId) {
        throw new ForbiddenException({
          code: "OWNERSHIP_VIOLATION_IDOR",
          message:
            "No tiene autorización para utilizar una ficha de preparación ajena.",
        });
      }
    }

    // 2. Resolver evaluación si se especifica
    if (validatedInput.assessmentId) {
      assessmentRecord = await this.prisma.assessment.findUnique({
        where: { id: validatedInput.assessmentId },
        include: { results: true },
      });

      if (!assessmentRecord) {
        throw new NotFoundException({
          code: "ASSESSMENT_NOT_FOUND",
          message: `La evaluación con ID ${validatedInput.assessmentId} no existe.`,
        });
      }

      if (assessmentRecord.userId !== userId) {
        throw new ForbiddenException({
          code: "OWNERSHIP_VIOLATION_IDOR",
          message: "No tiene autorización para utilizar una evaluación ajena.",
        });
      }
    }

    // 3. Negar ORIENTATION_LEVEL si no hay evaluación o resultado disponible (DOC-22 §121, S3)
    if (validatedFields.includes(QrShareableField.ORIENTATION_LEVEL)) {
      if (!assessmentRecord) {
        throw new BadRequestException({
          code: "ASSESSMENT_REQUIRED_FOR_ORIENTATION_LEVEL",
          message:
            "Debe proporcionar una evaluación válida para compartir el nivel orientativo (DOC-22 §121).",
        });
      }

      const primaryResult = assessmentRecord.results?.[0];
      if (!primaryResult || !primaryResult.orientationLevel) {
        throw new BadRequestException({
          code: "ASSESSMENT_RESULT_UNAVAILABLE",
          message:
            "La evaluación indicada no cuenta con un resultado u orientación aprobada disponible.",
        });
      }
    }

    // 4. Construir proyección exacta y minimizada desde las fuentes
    let projection: QrPassProjection;
    try {
      projection = buildProjectionFromSources({
        selectedFields: validatedFields,
        preparationSheet: preparationSheetRecord
          ? {
              concerns: preparationSheetRecord.concerns,
              questions: preparationSheetRecord.questions,
              goals: preparationSheetRecord.goals,
              selectedTopicIds: preparationSheetRecord.selectedTopicIds,
            }
          : null,
        assessmentResult: assessmentRecord?.results?.[0]
          ? {
              orientationLevel: assessmentRecord.results[0].orientationLevel,
            }
          : null,
      });
    } catch (err: any) {
      throw new BadRequestException({
        code: "INVALID_PROJECTION_BUILD",
        message:
          err?.message ||
          "No se pudo construir la proyección a partir de las fuentes.",
      });
    }

    // 5. Persistir preview congelado inmutable
    const previewDto = await this.createPreview(
      userId,
      validatedInput,
      projection,
      {
        preparationSheetRevision: preparationSheetRecord?.revision ?? undefined,
        assessmentCompletedAt:
          assessmentRecord?.processedAt?.toISOString?.() ?? undefined,
      },
    );

    const policyNotice = getQrPreviewPolicyNotice();

    return {
      ...previewDto,
      policyNotice,
    };
  }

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
  async getPreview(
    userId: string,
    previewId: string,
  ): Promise<QrPassPreviewDto> {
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
          message:
            "No tiene autorización para emitir un pase desde esta previsualización.",
        });
      }

      // S5: Previsualización ya consumida no puede duplicar pases
      if (preview.consumedAt !== null) {
        throw new ConflictException({
          code: "PREVIEW_ALREADY_CONSUMED",
          message:
            "Esta previsualización ya fue consumida y no puede generar otro pase.",
        });
      }

      // S5 / S6: Previsualización expirada rechaza emisión (now >= expiresAt)
      if (isQrPreviewExpired(preview.expiresAt, now)) {
        throw new ConflictException({
          code: "PREVIEW_EXPIRED",
          message:
            "La previsualización ha caducado (límite 10 minutos). Genere una nueva.",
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
   * Lista los pases QR propios del estudiante con paginación y sin exponer material secreto (CM-QRP-008 / S8).
   * RF-QR-07, HU-QR-06, RNF-SEC-04.
   * Anti-IDOR: filtra estrictamente por userId.
   * Estados dinámicamente resueltos contra el reloj del servidor.
   */
  async listPasses(
    userId: string,
    query?: ListQrPassesQueryDto,
    now: Date = new Date(),
  ): Promise<QrPassListResponseDto> {
    const page = query?.page ? Math.max(1, query.page) : 1;
    const pageSize = query?.pageSize
      ? Math.min(100, Math.max(1, query.pageSize))
      : 20;
    const skip = (page - 1) * pageSize;

    const [passes, total] = await Promise.all([
      this.prisma.qrPass.findMany({
        where: { userId },
        include: { preview: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
      }),
      this.prisma.qrPass.count({
        where: { userId },
      }),
    ]);

    const items: QrPassListItemDto[] = passes.map((pass) => {
      const effectiveStatus = resolveQrPassStatus(
        {
          status: pass.status as QrPassStatus,
          expiresAt: pass.expiresAt,
          revokedAt: pass.revokedAt,
        },
        now,
      );

      const selectedFields =
        (pass.preview?.selectedFields as QrShareableField[]) ?? [];

      const item: QrPassListItemDto = {
        id: pass.id,
        status: effectiveStatus,
        createdAt: pass.createdAt,
        issuedAt: pass.issuedAt,
        expiresAt: pass.expiresAt,
        consultedAt: pass.consultedAt ?? null,
        attendedAt: pass.attendedAt ?? null,
        revokedAt: pass.revokedAt ?? null,
        sharedFieldCount: selectedFields.length,
        sharedFields: selectedFields,
      };

      assertPassHasNoSecretMaterial(item as unknown as Record<string, unknown>);
      return item;
    });

    return {
      data: items,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1,
      },
    };
  }

  /**
   * Consulta detalle de un pase propio con verificación Anti-IDOR y sin exponer secretos criptográficos (S2, S8).
   * RF-QR-07, HU-QR-06, RNF-SEC-04.
   */
  async getPass(
    userId: string,
    passId: string,
    now: Date = new Date(),
  ): Promise<QrPassDetailDto> {
    const pass = await this.prisma.qrPass.findUnique({
      where: { id: passId },
      include: { preview: true },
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

    // Comprobar estado dinámico mediante la máquina de estados y reloj del servidor (S6, S8)
    const effectiveStatus = resolveQrPassStatus(
      {
        status: pass.status as QrPassStatus,
        expiresAt: pass.expiresAt,
        revokedAt: pass.revokedAt,
      },
      now,
    );

    const selectedFields =
      (pass.preview?.selectedFields as QrShareableField[]) ?? [];

    const detail: QrPassDetailDto = {
      ...this.mapToPassDto({ ...pass, status: effectiveStatus }),
      projection: pass.preview?.projection as QrPassProjection | undefined,
      sharedFields: selectedFields,
      sharedFieldCount: selectedFields.length,
    };

    // S8: Garantía estricta de no exposición de material secreto
    assertPassHasNoSecretMaterial(detail as unknown as Record<string, unknown>);

    return detail;
  }

  /**
   * Valida la usabilidad y vigencia de un pase QR ante consulta o reapertura profesional (CM-QRP-006 / S6).
   * Lanza 410 GoneException (QR_PASS_REVOKED) si el pase fue revocado.
   * Lanza 410 GoneException (QR_PASS_EXPIRED) si now >= expiresAt (now igual expiresAt deniega).
   * HU-QR-07/CA-01, RF-QR-05, DOC-22 §117.
   */
  async validatePassUsability(
    passId: string,
    now: Date = new Date(),
  ): Promise<QrPassDto> {
    const pass = await this.prisma.qrPass.findUnique({
      where: { id: passId },
    });

    if (!pass) {
      throw new NotFoundException({
        code: "QR_PASS_NOT_FOUND",
        message: `El pase QR con ID ${passId} no existe.`,
      });
    }

    const effectiveStatus = resolveQrPassStatus(
      {
        status: pass.status as QrPassStatus,
        expiresAt: pass.expiresAt,
        revokedAt: pass.revokedAt,
      },
      now,
    );

    if (effectiveStatus === QrPassStatus.REVOKED) {
      throw new GoneException({
        code: "QR_PASS_REVOKED",
        message: "Este pase ya no está disponible.",
      });
    }

    if (effectiveStatus === QrPassStatus.EXPIRED) {
      throw new GoneException({
        code: "QR_PASS_EXPIRED",
        message: "Este pase ya no está vigente.",
      });
    }

    return this.mapToPassDto({ ...pass, status: effectiveStatus });
  }

  /**
   * Revoca un pase QR en estado ACTIVE o CONSULTED (CM-QRP-007 / S7).
   * RF-QR-06, HU-QR-05, DOC-22 §117.
   * Transición terminal: revocado nunca vuelve a ACTIVE ni deriva a EXPIRED.
   * Idempotencia: si ya está revocado, responde 200 preservando revokedAt original (S7: repetir respuesta no reabre).
   * Anti-IDOR: solo el estudiante dueño puede revocar.
   */
  async revokePass(
    userId: string,
    passId: string,
    input?: RevokeQrPassDto,
    now: Date = new Date(),
  ): Promise<RevokeQrPassResponseDto> {
    if (input) {
      revokeQrPassDtoSchema.parse(input);
    }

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
        message: "No tiene autorización para revocar este pase QR.",
      });
    }

    // Idempotencia: si ya fue revocado previamente (S7: repetir respuesta no reabre)
    if (pass.status === QrPassStatus.REVOKED) {
      return {
        id: pass.id,
        status: QrPassStatus.REVOKED,
        revokedAt: pass.revokedAt ?? now,
        previousStatus: QrPassStatus.REVOKED,
        message: "El pase QR ya se encuentra revocado.",
      };
    }

    // Validar si el pase puede ser revocado o si ya expiró (S7 / DOC-22 §117)
    try {
      assertCanRevokeQrPass(
        {
          status: pass.status as QrPassStatus,
          expiresAt: pass.expiresAt,
        },
        now,
      );
    } catch (err: any) {
      throw new ConflictException({
        code: "QR_PASS_ALREADY_EXPIRED",
        message:
          err?.message || "No se puede revocar un pase QR que ya ha expirado.",
      });
    }

    const previousStatus = pass.status as QrPassStatus;

    // Actualizar el estado a REVOKED en base de datos
    const updated = await this.prisma.qrPass.update({
      where: { id: passId },
      data: {
        status: QrPassStatus.REVOKED,
        revokedAt: now,
      },
    });

    // Registrar auditoría append-only (RF-QR-06/CA-03, RNF-AUD-01)
    if (this.auditService) {
      await this.auditService.record({
        action: AuditAction.QR_PASS_REVOKED,
        entityType: "qr_pass",
        entityId: passId,
        actorId: userId,
        actorRole: UserRole.STUDENT,
        outcome: AuditOutcome.SUCCESS,
        metadata: {
          reason: input?.reason ?? "Revocación solicitada por el estudiante",
          previousStatus,
          revokedAt: now.toISOString(),
        },
      });
    }

    return {
      id: updated.id,
      status: QrPassStatus.REVOKED,
      revokedAt: updated.revokedAt ?? now,
      previousStatus,
      message: "Pase QR revocado exitosamente.",
    };
  }

  /**
   * Recupera y renderiza el código QR en formato PNG para el pase del estudiante (CM-QRP-009 / S9).
   * S9: Nuevo login recupera PNG con mismo token; revocado/expirado/ajeno falla.
   * DOC-22 §69: "GET /qr-passes/:id/image; dueño+consentimiento -> 200 PNG opaco no-store solo ACTIVE/CONSULTED vigentes; 410 revocado/vencido; 404 ajeno; ausencia clave: 503 seguro"
   */
  async getPassQrImage(
    userId: string,
    passId: string,
    now: Date = new Date(),
  ): Promise<Buffer> {
    const pass = await this.prisma.qrPass.findUnique({
      where: { id: passId },
    });

    if (!pass) {
      throw new NotFoundException("Pase QR no encontrado.");
    }

    if (pass.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tienes permiso para acceder a este pase QR.",
      );
    }

    // Validar usabilidad y estado de ciclo de vida (S6 / S9)
    try {
      assertPassUsable(pass, now);
    } catch (error: any) {
      throw new GoneException(
        error?.message || "Este pase ya no está disponible.",
      );
    }

    // Descifrar el token opaco original (DOC-22 §125, CM-QRP-003)
    // Ausencia de clave o fallo criptográfico arroja ServiceUnavailableException
    const token = this.qrCryptoService.decryptToken({
      ciphertext: pass.ciphertext,
      keyId: pass.keyId,
      nonce: pass.nonce,
      tag: pass.tag,
    });

    // Renderizar imagen PNG del código QR que contiene ÚNICAMENTE el token opaco
    return QRCode.toBuffer(token, {
      type: "png",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 300,
    });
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
