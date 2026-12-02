import { describe, it, expect } from "vitest";
import {
  QR_PREVIEW_EXPIRY_MINUTES,
  QR_PASS_DEFAULT_VALIDITY_DAYS,
  QR_PASS_VALIDITY_MINUTES,
  QrShareableField,
  QrPassStatus,
  assertPreviewHasNoToken,
  assertProjectionDoesNotContainRawScoresOrAnswers,
  assertShareableFieldsSelection,
  computeProjectionHash,
  assertProjectionIntegrity,
  assertValidQrPassTransition,
  assertPreviewNotStale,
  isQrPreviewExpired,
  isQrPassExpired,
  resolveQrPassStatus,
  assertPassUsable,
  assertCanRevokeQrPass,
  assertPassHasNoSecretMaterial,
  NO_STORE_CACHE_HEADERS,
  assertNoStoreHeaders,
  buildProjectionFromSources,
  getQrPreviewPolicyNotice,
  QrPassProjection,
  QrPassPreviewDto,
  RevokeQrPassResponseDto,
} from "./qr-pass";

describe("QR Pass & Preview Contracts (CM-QRP-001 / S2)", () => {
  describe("Constantes de vigencia y ciclo de vida (DOC-22)", () => {
    it("fija la expiración de la previsualización en exactamente 10 minutos (DOC-22 §110, §137)", () => {
      expect(QR_PREVIEW_EXPIRY_MINUTES).toBe(10);
    });

    it("fija la vigencia por defecto del pase QR en 7 días (DEC-P01, DOC-22 §123)", () => {
      expect(QR_PASS_DEFAULT_VALIDITY_DAYS).toBe(7);
    });
  });

  describe("Aislamiento de token en Previsualización (S2: preview no tiene token)", () => {
    it("permite un objeto preview válido sin secretos ni credenciales", () => {
      const validPreview: Partial<QrPassPreviewDto> = {
        id: "prev-123",
        userId: "user-456",
        selectedFields: [
          QrShareableField.ORIENTATION_LEVEL,
          QrShareableField.GOALS,
        ],
        projection: {
          orientationLevel: "Sintomatología Leve",
          goals: "Aprender técnicas de manejo del estrés",
        },
        projectionHash: "hash-abc",
        expiresAt: new Date(Date.now() + 600000),
      };

      expect(() => assertPreviewHasNoToken(validPreview as any)).not.toThrow();
    });

    it("rechaza categóricamente un preview que contenga token en texto plano o campos de cifrado", () => {
      const poisonedPreview = {
        id: "prev-123",
        userId: "user-456",
        token: "opaque-secret-token",
        tokenHash: "abc123hash",
      };

      expect(() => assertPreviewHasNoToken(poisonedPreview as any)).toThrow(
        /PREVIEW_TOKEN_CONTAMINATION/,
      );
    });

    it("rechaza si contiene ciphertext, nonce o keyId en el preview", () => {
      const encryptedPreview = {
        id: "prev-123",
        ciphertext: "encrypted-data",
        keyId: "k-1",
      };

      expect(() => assertPreviewHasNoToken(encryptedPreview as any)).toThrow(
        /PREVIEW_TOKEN_CONTAMINATION/,
      );
    });
  });

  describe("Inmutabilidad y minimización de la proyección (S2 / RNF-SEC-03)", () => {
    it("permite proyecciones legítimas con etiquetas orientativas y notas seleccionadas", () => {
      const projection: QrPassProjection = {
        orientationLevel: "Acompañamiento Orientativo Sugerido",
        selectedTopics: ["ansiedad-academica", "manejo-del-tiempo"],
        concerns: "Dificultad para concentrarme en exámenes",
        questions: "¿Cómo son las sesiones?",
        goals: "Mejorar mi rendimiento académico",
      };

      expect(() =>
        assertProjectionDoesNotContainRawScoresOrAnswers(projection),
      ).not.toThrow();
    });

    it("rechaza proyecciones contaminadas con puntajes crudos (phq9_total, gad7_total)", () => {
      const poisoned = {
        orientationLevel: "Moderado",
        phq9_total: 14,
        gad7_total: 9,
      };

      expect(() =>
        assertProjectionDoesNotContainRawScoresOrAnswers(poisoned as any),
      ).toThrow(/RAW_CLINICAL_SCORES_FORBIDDEN/);
    });

    it("rechaza proyecciones que intenten incluir respuestas crudas a ítems de evaluación", () => {
      const poisoned = {
        orientationLevel: "Leve",
        rawAnswers: { phq9_1: 2, phq9_2: 1 },
      };

      expect(() =>
        assertProjectionDoesNotContainRawScoresOrAnswers(poisoned as any),
      ).toThrow(/RAW_CLINICAL_SCORES_FORBIDDEN/);
    });

    it("calcula hash determinista independiente del orden de las claves", () => {
      const projA: QrPassProjection = {
        orientationLevel: "Nivel 1",
        goals: "Objetivo A",
        concerns: "Preocupación B",
      };
      const projB: QrPassProjection = {
        concerns: "Preocupación B",
        orientationLevel: "Nivel 1",
        goals: "Objetivo A",
      };

      const hashA = computeProjectionHash(projA);
      const hashB = computeProjectionHash(projB);

      expect(hashA).toBe(hashB);
      expect(hashA).toMatch(/^[a-f0-9]{64}$/); // SHA-256 en hexadecimal
    });

    it("detecta manipulación o alteración de la proyección persistida congelada", () => {
      const originalProj: QrPassProjection = {
        orientationLevel: "Nivel 1",
        goals: "Objetivo original",
      };
      const hash = computeProjectionHash(originalProj);

      // Verificación exitosa con la proyección intacta
      expect(() => assertProjectionIntegrity(originalProj, hash)).not.toThrow();

      // Falla si la proyección fue alterada o reconstruida desde ficha actual
      const alteredProj: QrPassProjection = {
        orientationLevel: "Nivel 1",
        goals: "Objetivo modificado posterior",
      };
      expect(() => assertProjectionIntegrity(alteredProj, hash)).toThrow(
        /PROJECTION_INTEGRITY_COMPROMISED/,
      );
    });
  });

  describe("Selección de campos compartibles (RF-QR-02/CA-01, CA-02)", () => {
    it("exige al menos un campo seleccionado para compartir", () => {
      expect(() => assertShareableFieldsSelection([])).toThrow(
        /AT_LEAST_ONE_FIELD_REQUIRED/,
      );
    });

    it("rechaza campos no autorizados o ajenos a la lista cerrada", () => {
      expect(() =>
        assertShareableFieldsSelection([
          QrShareableField.GOALS,
          "RAW_DIAGNOSIS" as any,
        ]),
      ).toThrow(/UNAUTHORIZED_SHAREABLE_FIELD/);
    });

    it("acepta selecciones legítimas y deduplica campos repetidos", () => {
      const validated = assertShareableFieldsSelection([
        QrShareableField.ORIENTATION_LEVEL,
        QrShareableField.GOALS,
        QrShareableField.GOALS,
      ]);
      expect(validated).toEqual([
        QrShareableField.ORIENTATION_LEVEL,
        QrShareableField.GOALS,
      ]);
    });
  });

  describe("Máquina de estados del pase QR (S2, DOC-22 §117)", () => {
    it("permite transiciones válidas desde ACTIVE", () => {
      expect(() =>
        assertValidQrPassTransition(
          QrPassStatus.ACTIVE,
          QrPassStatus.CONSULTED,
        ),
      ).not.toThrow();
      expect(() =>
        assertValidQrPassTransition(QrPassStatus.ACTIVE, QrPassStatus.REVOKED),
      ).not.toThrow();
      expect(() =>
        assertValidQrPassTransition(QrPassStatus.ACTIVE, QrPassStatus.EXPIRED),
      ).not.toThrow();
    });

    it("permite transiciones válidas desde CONSULTED", () => {
      expect(() =>
        assertValidQrPassTransition(
          QrPassStatus.CONSULTED,
          QrPassStatus.REVOKED,
        ),
      ).not.toThrow();
      expect(() =>
        assertValidQrPassTransition(
          QrPassStatus.CONSULTED,
          QrPassStatus.EXPIRED,
        ),
      ).not.toThrow();
    });

    it("prohíbe regresar desde CONSULTED hacia ACTIVE", () => {
      expect(() =>
        assertValidQrPassTransition(
          QrPassStatus.CONSULTED,
          QrPassStatus.ACTIVE,
        ),
      ).toThrow(/INVALID_QR_PASS_TRANSITION/);
    });

    it("prohíbe que un pase REVOKED pase a ACTIVE, CONSULTED o EXPIRED (terminal, no borra revocación)", () => {
      expect(() =>
        assertValidQrPassTransition(QrPassStatus.REVOKED, QrPassStatus.ACTIVE),
      ).toThrow(/INVALID_QR_PASS_TRANSITION/);
      expect(() =>
        assertValidQrPassTransition(QrPassStatus.REVOKED, QrPassStatus.EXPIRED),
      ).toThrow(/INVALID_QR_PASS_TRANSITION/);
    });

    it("prohíbe transiciones desde un pase EXPIRED hacia estados activos o consultados", () => {
      expect(() =>
        assertValidQrPassTransition(QrPassStatus.EXPIRED, QrPassStatus.ACTIVE),
      ).toThrow(/INVALID_QR_PASS_TRANSITION/);
    });
  });

  describe("Cálculo y comprobación de expiración", () => {
    it("determina expiración de preview exactamente con el reloj", () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const future = new Date("2026-10-29T17:05:00Z");
      const past = new Date("2026-10-29T16:59:59Z");

      expect(isQrPreviewExpired(future, now)).toBe(false);
      expect(isQrPreviewExpired(now, now)).toBe(true); // now igual a expiresAt deniega
      expect(isQrPreviewExpired(past, now)).toBe(true);
    });

    it("determina expiración de pase QR exactamente con el reloj", () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const future = new Date("2026-11-05T17:00:00Z");
      const past = new Date("2026-10-28T17:00:00Z");

      expect(isQrPassExpired(future, now)).toBe(false);
      expect(isQrPassExpired(now, now)).toBe(true);
      expect(isQrPassExpired(past, now)).toBe(true);
    });
  });

  describe("Construcción y minimización exacta de Proyección (CM-QRP-002 / S3)", () => {
    const mockSheet = {
      concerns: "Preocupaciones sobre rendimiento",
      questions: "¿Cómo solicito una sesión de seguimiento?",
      goals: "Aprender a organizar mi horario",
      selectedTopicIds: ["estres-academico", "organizacion"],
    };

    const mockAssessmentResult = {
      orientationLevel: "Acompañamiento Orientativo Sugerido",
    };

    it("niega ORIENTATION_LEVEL si no se proporciona resultado de evaluación (S3 / DOC-22 §121)", () => {
      expect(() =>
        buildProjectionFromSources({
          selectedFields: [QrShareableField.ORIENTATION_LEVEL],
          preparationSheet: mockSheet,
          assessmentResult: null, // Sin assessment
        }),
      ).toThrow(/ASSESSMENT_RESULT_UNAVAILABLE/);
    });

    it("proyecta EXACTAMENTE los campos seleccionados y omite los no autorizados (S3 / RNF-PRI-04)", () => {
      // Estudiante sólo selecciona GOALS
      const projection = buildProjectionFromSources({
        selectedFields: [QrShareableField.GOALS],
        preparationSheet: mockSheet,
        assessmentResult: mockAssessmentResult,
      });

      expect(projection.goals).toBe("Aprender a organizar mi horario");
      // Los campos no seleccionados DEBEN ser estrictamente undefined
      expect(projection.concerns).toBeUndefined();
      expect(projection.questions).toBeUndefined();
      expect(projection.selectedTopics).toBeUndefined();
      expect(projection.orientationLevel).toBeUndefined();
    });

    it("proyecta exactamente ORIENTATION_LEVEL y CONCERNS cuando ambos son solicitados", () => {
      const projection = buildProjectionFromSources({
        selectedFields: [
          QrShareableField.ORIENTATION_LEVEL,
          QrShareableField.CONCERNS,
        ],
        preparationSheet: mockSheet,
        assessmentResult: mockAssessmentResult,
      });

      expect(projection.orientationLevel).toBe(
        "Acompañamiento Orientativo Sugerido",
      );
      expect(projection.concerns).toBe("Preocupaciones sobre rendimiento");
      expect(projection.goals).toBeUndefined();
      expect(projection.questions).toBeUndefined();
      expect(projection.selectedTopics).toBeUndefined();
    });

    it("falla si los campos seleccionados no tienen contenido disponible en las fuentes (al menos un campo con datos)", () => {
      expect(() =>
        buildProjectionFromSources({
          selectedFields: [QrShareableField.GOALS],
          preparationSheet: { ...mockSheet, goals: null }, // Sin contenido
          assessmentResult: null,
        }),
      ).toThrow(/NO_SHAREABLE_CONTENT_AVAILABLE/);
    });

    it("retorna aviso y condiciones de uso del QR conforme a la política (RNF-EXP-05/CA-01, RF-QR-03/CA-02)", () => {
      const notice = getQrPreviewPolicyNotice();

      expect(notice.expiryMinutes).toBe(10);
      expect(notice.validityDays).toBe(7);
      expect(notice.canRevoke).toBe(true);
      expect(notice.noLlmHistoryShared).toBe(true);
      expect(notice.rawClinicalScoresExcluded).toBe(true);
      expect(notice.termsOfUse).toBeDefined();
    });
  });

  describe("Emisión y vigencia del Pase QR (CM-QRP-004 / S5)", () => {
    it("fija la vigencia del pase en exactamente 10080 minutos (7 días)", () => {
      expect(QR_PASS_VALIDITY_MINUTES).toBe(10080);
    });

    it("pasa la validación si la preview está vigente y la revisión coincide", () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const preview = {
        expiresAt: new Date("2026-10-29T17:08:00Z"),
        sourcePreparationSheetRevision: 2,
      };

      expect(() => assertPreviewNotStale(preview, 2, now)).not.toThrow();
    });

    it("falla con PREVIEW_EXPIRED si la preview superó los 10 minutos (S5)", () => {
      const now = new Date("2026-10-29T17:10:00Z");
      const preview = {
        expiresAt: new Date("2026-10-29T17:09:59Z"),
        sourcePreparationSheetRevision: 2,
      };

      expect(() => assertPreviewNotStale(preview, 2, now)).toThrow(
        /PREVIEW_EXPIRED/,
      );
    });

    it("falla con PREVIEW_STALE si la ficha vinculada cambió de revisión (S5 / DOC-22 §123)", () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const preview = {
        expiresAt: new Date("2026-10-29T17:08:00Z"),
        sourcePreparationSheetRevision: 2,
      };

      // Ficha actual incrementó a revisión 3
      expect(() => assertPreviewNotStale(preview, 3, now)).toThrow(
        /PREVIEW_STALE/,
      );
    });
  });

  describe("Control de ciclo de vida y expiración estricta del pase QR (CM-QRP-006 / S6)", () => {
    const expiresAtUtc = "2026-11-05T17:00:00.000Z";
    const expiresAt = new Date(expiresAtUtc);

    describe("resolveQrPassStatus (S6)", () => {
      it("retorna ACTIVE si el pase está activo y now es estrictamente previo a expiresAt", () => {
        const now = new Date("2026-11-05T16:59:59.999Z");
        const status = resolveQrPassStatus(
          { status: QrPassStatus.ACTIVE, expiresAt },
          now,
        );
        expect(status).toBe(QrPassStatus.ACTIVE);
      });

      it("now igual expiresAt deniega: retorna EXPIRED en el límite exacto (S6)", () => {
        const now = new Date(expiresAtUtc);
        const status = resolveQrPassStatus(
          { status: QrPassStatus.ACTIVE, expiresAt },
          now,
        );
        expect(status).toBe(QrPassStatus.EXPIRED);
      });

      it("retorna EXPIRED si now supera expiresAt", () => {
        const now = new Date("2026-11-05T17:00:00.001Z");
        const status = resolveQrPassStatus(
          { status: QrPassStatus.ACTIVE, expiresAt },
          now,
        );
        expect(status).toBe(QrPassStatus.EXPIRED);
      });

      it("retorna CONSULTED si el pase fue consultado y sigue vigente", () => {
        const now = new Date("2026-11-05T16:00:00.000Z");
        const status = resolveQrPassStatus(
          { status: QrPassStatus.CONSULTED, expiresAt },
          now,
        );
        expect(status).toBe(QrPassStatus.CONSULTED);
      });

      it("retorna EXPIRED si el pase fue consultado pero now alcanzó o superó expiresAt", () => {
        const now = new Date(expiresAtUtc);
        const status = resolveQrPassStatus(
          { status: QrPassStatus.CONSULTED, expiresAt },
          now,
        );
        expect(status).toBe(QrPassStatus.EXPIRED);
      });

      it("revocado nunca vuelve ACTIVE ni deriva a EXPIRED para borrar revocación (S6)", () => {
        const past = new Date("2026-11-01T10:00:00.000Z");
        const exactlyExpired = new Date(expiresAtUtc);
        const farFuture = new Date("2026-11-10T10:00:00.000Z");

        // Caso 1: revocado antes de expirar
        expect(
          resolveQrPassStatus(
            { status: QrPassStatus.REVOKED, expiresAt, revokedAt: past },
            past,
          ),
        ).toBe(QrPassStatus.REVOKED);

        // Caso 2: revocado en el instante de expiración -> NO deriva a EXPIRED
        expect(
          resolveQrPassStatus(
            { status: QrPassStatus.REVOKED, expiresAt, revokedAt: past },
            exactlyExpired,
          ),
        ).toBe(QrPassStatus.REVOKED);

        // Caso 3: revocado tras pasar la fecha de vencimiento -> NO borra la revocación
        expect(
          resolveQrPassStatus(
            { status: QrPassStatus.REVOKED, expiresAt, revokedAt: past },
            farFuture,
          ),
        ).toBe(QrPassStatus.REVOKED);
      });
    });

    describe("isQrPassExpired con zonas horarias (RNF-COMP-06 / S6)", () => {
      it("timezone no extiende: diferentes representaciones de zona horaria evalúan el mismo instante UTC (S6)", () => {
        // expiresAt es 17:00:00Z
        // En zona Ayacucho/Perú (UTC-5), las 12:00:00-05:00 corresponden exactamente a 17:00:00Z
        const nowAyacucho = new Date("2026-11-05T12:00:00.000-05:00");
        expect(isQrPassExpired(expiresAt, nowAyacucho)).toBe(true);

        // En zona Tokio (UTC+9), las 02:00:00+09:00 del día siguiente corresponden a 17:00:00Z
        const nowTokyo = new Date("2026-11-06T02:00:00.000+09:00");
        expect(isQrPassExpired(expiresAt, nowTokyo)).toBe(true);

        // Un milisegundo antes en zona local sigue vigente
        const oneMsBefore = new Date("2026-11-05T11:59:59.999-05:00");
        expect(isQrPassExpired(expiresAt, oneMsBefore)).toBe(false);
      });
    });

    describe("assertPassUsable (S6 / RF-QR-05 / HU-QR-07)", () => {
      it("permite la operación si el pase está ACTIVE y dentro de vigencia", () => {
        const now = new Date("2026-11-05T16:00:00.000Z");
        expect(() =>
          assertPassUsable({ status: QrPassStatus.ACTIVE, expiresAt }, now),
        ).not.toThrow();
      });

      it("permite reapertura si el pase está CONSULTED y dentro de vigencia", () => {
        const now = new Date("2026-11-05T16:00:00.000Z");
        expect(() =>
          assertPassUsable({ status: QrPassStatus.CONSULTED, expiresAt }, now),
        ).not.toThrow();
      });

      it("deniega con QR_PASS_EXPIRED si now es igual a expiresAt (S6)", () => {
        const now = new Date(expiresAtUtc);
        expect(() =>
          assertPassUsable({ status: QrPassStatus.ACTIVE, expiresAt }, now),
        ).toThrow(/QR_PASS_EXPIRED/);
      });

      it("deniega con QR_PASS_EXPIRED si now superó expiresAt (RF-QR-05/CA-01)", () => {
        const now = new Date("2026-11-05T17:00:01.000Z");
        expect(() =>
          assertPassUsable({ status: QrPassStatus.ACTIVE, expiresAt }, now),
        ).toThrow(/QR_PASS_EXPIRED/);
      });

      it("deniega con QR_PASS_REVOKED si el pase fue revocado", () => {
        const now = new Date("2026-11-01T10:00:00.000Z");
        expect(() =>
          assertPassUsable(
            { status: QrPassStatus.REVOKED, expiresAt, revokedAt: now },
            now,
          ),
        ).toThrow(/QR_PASS_REVOKED/);
      });

      it("deniega con QR_PASS_REVOKED y no enmascara como expirado aun tras pasar la fecha de vencimiento (S6)", () => {
        const future = new Date("2026-11-10T10:00:00.000Z");
        expect(() =>
          assertPassUsable(
            {
              status: QrPassStatus.REVOKED,
              expiresAt,
              revokedAt: new Date("2026-11-01T10:00:00.000Z"),
            },
            future,
          ),
        ).toThrow(/QR_PASS_REVOKED/);
      });
    });
  });

  describe("Revocación de Pase QR y salvaguarda de replay (CM-QRP-007 / S7)", () => {
    const expiresAt = new Date(Date.now() + 7 * 86400000);

    describe("assertCanRevokeQrPass (RF-QR-06 / S7)", () => {
      it("permite revocar un pase en estado ACTIVE", () => {
        expect(() =>
          assertCanRevokeQrPass({ status: QrPassStatus.ACTIVE, expiresAt }),
        ).not.toThrow();
      });

      it("permite revocar tras consulta: un pase CONSULTED puede ser revocado en cualquier momento (DOC-22 §117 / S7)", () => {
        expect(() =>
          assertCanRevokeQrPass({ status: QrPassStatus.CONSULTED, expiresAt }),
        ).not.toThrow();
      });

      it("permite la ruta idempotente si el pase ya se encuentra REVOKED", () => {
        expect(() =>
          assertCanRevokeQrPass({ status: QrPassStatus.REVOKED, expiresAt }),
        ).not.toThrow();
      });

      it("prohíbe revocar un pase que ya está EXPIRED", () => {
        expect(() =>
          assertCanRevokeQrPass({ status: QrPassStatus.EXPIRED, expiresAt }),
        ).toThrow(/CANNOT_REVOKE_EXPIRED_PASS/);
      });
    });

    describe("Salvaguardas de Reopen y Replay tras revocación (S7)", () => {
      it("revocación tras consulta deniega reopen: una vez revocado, assertPassUsable deniega inmediatamente con QR_PASS_REVOKED (S7)", () => {
        const pass = {
          status: QrPassStatus.REVOKED,
          expiresAt,
          revokedAt: new Date("2026-11-01T12:00:00.000Z"),
        };
        const attemptReopenTime = new Date("2026-11-01T12:05:00.000Z");

        expect(() => assertPassUsable(pass, attemptReopenTime)).toThrow(
          /QR_PASS_REVOKED/,
        );
      });

      it("repetir respuesta no reabre: la máquina de estados prohíbe terminantemente transicionar desde REVOKED hacia ACTIVE o CONSULTED (S7)", () => {
        expect(() =>
          assertValidQrPassTransition(
            QrPassStatus.REVOKED,
            QrPassStatus.ACTIVE,
          ),
        ).toThrow(/INVALID_QR_PASS_TRANSITION/);

        expect(() =>
          assertValidQrPassTransition(
            QrPassStatus.REVOKED,
            QrPassStatus.CONSULTED,
          ),
        ).toThrow(/INVALID_QR_PASS_TRANSITION/);
      });
    });
  });

  describe("Protección y ausencia de material secreto en vistas de Pase QR (CM-QRP-008 / S8)", () => {
    it("permite un DTO de detalle de pase legítimo sin secretos criptográficos", () => {
      const cleanPass = {
        id: "pass-123",
        userId: "user-456",
        status: QrPassStatus.ACTIVE,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 86400000),
        sharedFields: [QrShareableField.GOALS],
        sharedFieldCount: 1,
        projection: { goals: "Mis objetivos" },
      };

      expect(() => assertPassHasNoSecretMaterial(cleanPass)).not.toThrow();
    });

    it("rechaza si el DTO contiene token en texto plano (S8: respuesta no expone material secreto)", () => {
      const poisoned = {
        id: "pass-123",
        token: "opaque-secret-token",
      };

      expect(() => assertPassHasNoSecretMaterial(poisoned)).toThrow(
        /PASS_SECRET_CONTAMINATION/,
      );
    });

    it("rechaza si el DTO contiene tokenHash o token_hash", () => {
      expect(() =>
        assertPassHasNoSecretMaterial({
          id: "pass-123",
          tokenHash: "hash-123",
        }),
      ).toThrow(/PASS_SECRET_CONTAMINATION/);

      expect(() =>
        assertPassHasNoSecretMaterial({
          id: "pass-123",
          token_hash: "hash-123",
        }),
      ).toThrow(/PASS_SECRET_CONTAMINATION/);
    });

    it("rechaza si el DTO contiene ciphertext, nonce, tag o keyId", () => {
      expect(() =>
        assertPassHasNoSecretMaterial({ id: "pass-123", ciphertext: "ct-123" }),
      ).toThrow(/PASS_SECRET_CONTAMINATION/);

      expect(() =>
        assertPassHasNoSecretMaterial({ id: "pass-123", nonce: "nonce-12" }),
      ).toThrow(/PASS_SECRET_CONTAMINATION/);

      expect(() =>
        assertPassHasNoSecretMaterial({ id: "pass-123", tag: "tag-16" }),
      ).toThrow(/PASS_SECRET_CONTAMINATION/);

      expect(() =>
        assertPassHasNoSecretMaterial({ id: "pass-123", keyId: "k-1" }),
      ).toThrow(/PASS_SECRET_CONTAMINATION/);
    });

    it("detecta material secreto contaminado dentro de objetos anidados", () => {
      const nestedPoisoned = {
        id: "pass-123",
        meta: {
          secret: "private-key-material",
        },
      };

      expect(() => assertPassHasNoSecretMaterial(nestedPoisoned)).toThrow(
        /PASS_SECRET_CONTAMINATION/,
      );
    });
  });

  describe("Cabeceras de no almacenamiento para imagen del pase QR (CM-QRP-009 / S9 / RNF-SEC-07)", () => {
    it("NO_STORE_CACHE_HEADERS contiene directivas estrictas de seguridad (Cache-Control, Pragma, Expires)", () => {
      expect(NO_STORE_CACHE_HEADERS["Cache-Control"]).toBe(
        "no-store, no-cache, must-revalidate, private",
      );
      expect(NO_STORE_CACHE_HEADERS["Pragma"]).toBe("no-cache");
      expect(NO_STORE_CACHE_HEADERS["Expires"]).toBe("0");
    });

    it("assertNoStoreHeaders valida exitosamente cabeceras conformes", () => {
      expect(() =>
        assertNoStoreHeaders({
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
          Pragma: "no-cache",
          Expires: "0",
        }),
      ).not.toThrow();

      // Comprobación insensible a mayúsculas/minúsculas
      expect(() =>
        assertNoStoreHeaders({
          "cache-control": "no-store",
          pragma: "no-cache",
          expires: "0",
        }),
      ).not.toThrow();
    });

    it("assertNoStoreHeaders rechaza si falta o es inválido Cache-Control", () => {
      expect(() =>
        assertNoStoreHeaders({
          "Cache-Control": "public, max-age=3600",
          Pragma: "no-cache",
          Expires: "0",
        }),
      ).toThrow(/CACHE_CONTROL_NO_STORE_REQUIRED/);

      expect(() =>
        assertNoStoreHeaders({
          Pragma: "no-cache",
          Expires: "0",
        }),
      ).toThrow(/CACHE_CONTROL_NO_STORE_REQUIRED/);
    });

    it("assertNoStoreHeaders rechaza si falta o es inválido Pragma no-cache", () => {
      expect(() =>
        assertNoStoreHeaders({
          "Cache-Control": "no-store",
          Expires: "0",
        }),
      ).toThrow(/PRAGMA_NO_CACHE_REQUIRED/);
    });

    it("assertNoStoreHeaders rechaza si falta o es inválido Expires 0", () => {
      expect(() =>
        assertNoStoreHeaders({
          "Cache-Control": "no-store",
          Pragma: "no-cache",
          Expires: "3600",
        }),
      ).toThrow(/EXPIRES_ZERO_REQUIRED/);
    });
  });
});
