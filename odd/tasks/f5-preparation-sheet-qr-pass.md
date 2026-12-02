# Bloque F5 — Ficha Privada y Pase QR Voluntario

Feature: Ficha de preparación personal privada, previsualizaciones voluntarias, cifrado simétrico AES-256-GCM, emisión transaccional, control de ciclo de vida, revocación y renderizado seguro de QR (Backend).
Branch: `feature/f5-preparation-sheet-qr-pass`

## Specs

- S1: "CRUD fichas con texto límites revision y minimización; fijar source MANUAL/LLM_DRAFT/MIXED; no enviar contenido a proveedor; todos los endpoints verifican dueño; XSS no se ejecuta; cambios incrementan revision para preview (RF-QR-01, HU-QR-01, HU-QR-02, RNF-SEC-04)."
- S2: "FK/unique/checks y rollback reales; preview no tiene token; proyección persistida no reconstruida desde ficha actual (RF-QR-02, RF-QR-03, HU-QR-03, RNF-SEC-03)."
- S3: "Cliente que pide campo ajeno/prohibido falla; preview contiene exactamente valores/orden seleccionados (RF-QR-02, RF-QR-03, HU-QR-03)."
- S4: "Decodificación no revela ID ni salud; canarios token/ciphertext no logueados; clave inválida rechazada (RF-QR-04, RNF-SEC-01, RNF-SEC-10)."
- S5: "Preview vieja 409 y consumida no duplicada; rollback no deja pase parcial; reintento no reinicia expiración (RF-QR-04, CM-SEC-005, CM-IDN-011)."
- S6: "now igual expiresAt deniega; timezone no extiende; revocado nunca vuelve ACTIVE ni deriva a EXPIRED para borrar revocación (RF-QR-05, RF-QR-07, HU-QR-07)."
- S7: "Revocación tras consulta deniega reopen/image/replay; ajeno denegado; repetir respuesta no reabre (RF-QR-06, RF-QR-07, CM-SEC-005)."
- S8: "StudentB no ve lista/detalle; estados calculados; respuesta no expone material secreto (RF-QR-05, RF-QR-08, RNF-SEC-04)."
- S9: "Nuevo login recupera PNG con mismo token; revocado/expirado/ajeno falla; Cache-Control no-store comprobado (RF-QR-05, RF-QR-08, RNF-SEC-04, RNF-SEC-07)."

## Tasks

- [x] **CM-FIC-001**: Implementar ficha privada y control de revisión (linked `S1`, route `inline`, commit `c1c59c1`, evidence: `docs/evidencias/fic-001-preparation-sheet-crud-anti-idor.md`)
- [x] **CM-QRP-001**: Modelar pase QR y previsualizaciones (linked `S2`, route `inline`, commit `be2bc9b`, evidence: `docs/evidencias/qrp-001-pass-preview-frozen-projection.md`)
- [x] **CM-QRP-002**: Generar previsualización voluntaria con proyección inmutable (linked `S3`, route `inline`, commit `ee34dc7`, evidence: `docs/evidencias/qrp-002-preview-granular-selection.md`)
- [x] **CM-QRP-003**: Cifrar token y payload QR con AES-256-GCM (linked `S4`, route `inline`, commit `c16b737`, evidence: `docs/evidencias/qrp-003-token-aes-256-gcm-encryption.md`)
- [x] **CM-QRP-004**: Emitir pase QR transaccional con expiración y hash (linked `S5`, route `inline`, commit `2d84f3a`, evidence: `docs/evidencias/qrp-004-transactional-qr-issuance.md`)
- [x] **CM-QRP-006**: Control de ciclo de vida y expiración estricta del pase QR (linked `S6`, route `inline`, commit `5b8f701`, evidence: `docs/evidencias/qrp-006-lifecycle-strict-expiration.md`)
- [x] **CM-QRP-007**: Revocar pase QR y salvaguarda de replay (linked `S7`, route `inline`, commit `3f0e0b2`, evidence: `docs/evidencias/qrp-007-pass-revocation-replay-safeguards.md`)
- [x] **CM-QRP-008**: Listar y consultar detalle del pase QR propio (linked `S8`, route `inline`, commit `298bc3b`, evidence: `docs/evidencias/qrp-008-pass-list-detail-anti-idor.md`)
- [x] **CM-QRP-009**: Servir imagen PNG del pase QR con cabeceras de no almacenamiento (linked `S9`, route `inline`, commit `b701464`, evidence: `docs/evidencias/qrp-009-pass-qr-image-no-store.md`)

## Log

- **L1 (Original):** "adelante, reucera e starea por tarea" -> Autorización explícita para iniciar el bloque F5 (Ficha Privada y Pase QR Voluntario — Backend) con ejecución estricta tarea por tarea.
- **L2 (CM-FIC-001):** Implementado CRUD de ficha privada con límites de texto, Anti-IDOR estricto (403), concurrencia optimista (409 ante expectedRevision discrepante) y sanitización XSS. 23 pruebas pasando (10 contracts + 13 service). Commit c1c59c1.
- **L3 (CM-QRP-001):** Modeladas previsualizaciones y pases QR con aislamiento de tokens (preview no tiene token), proyección persistida congelada con hash SHA-256 e integridad, rollback transaccional real, y vigencias de 10 min y 7 días. 34 nuevas pruebas pasando (20 contracts + 14 service), 57 acumuladas. Commit be2bc9b.
- **L4 (CM-QRP-002):** Implementada generación de previsualización con selección granular estricta (falla ante campos ajenos/prohibidos), negación de ORIENTATION_LEVEL sin evaluación/resultado orientativo, minimización exacta de campos seleccionados, Anti-IDOR en fuentes y aviso de política con 10 min de preview y 7 días de pase. 14 nuevas pruebas pasando (5 contracts + 6 service + 3 controller), 71 acumuladas. Commit ee34dc7.
- **L5 (CM-QRP-003):** Implementado motor criptográfico simétrico AES-256-GCM (clave 32 bytes, nonces 12 bytes únicos, auth tag 16 bytes), token opaco de 32 bytes de entropía sin PII ni datos de salud, lookup determinista SHA-256 en tiempo constante, rechazo de clave inválida, respuesta 503 ante ausencia de clave y sanitización de canarios en logs. 17 nuevas pruebas pasando (11 contracts + 6 service), 88 acumuladas. Commit c16b737.
- **L6 (CM-QRP-004):** Implementada emisión transaccional atómica de pases QR con vigencia de 10080 minutos (7 días), validación 409 de preview vieja (PREVIEW_EXPIRED a 10 min y PREVIEW_STALE ante cambio de revisión en ficha), consumo único sin duplicación, reintento idempotente que no reinicia expiración, rollback real ante fallos de persistencia y Anti-IDOR. 11 nuevas pruebas pasando (4 contracts + 6 service + 1 controller), 99 acumuladas. Commit 2d84f3a.
- **L7 (CM-QRP-006):** Implementado control de ciclo de vida y expiración estricta del pase QR (now igual expiresAt deniega acceso en el límite exacto; timezone no extiende la vigencia UTC; revocado nunca vuelve a ACTIVE ni deriva a EXPIRED para borrar la revocación; máquina de estados con estados terminales inmutables y validación de usabilidad 410 GoneException). 26 nuevas pruebas pasando (13 contracts + 13 service), 125 acumuladas. Commit 5b8f701.
- **L8 (CM-QRP-007):** Implementada revocación de pase QR (POST /qr-passes/:id/revoke) con confirmación, fijación de revokedAt, auditoría inmutable QR_PASS_REVOKED, revocación permitida de ACTIVE y tras consulta (CONSULTED), salvaguarda de reopen (validatePassUsability deniega con 410 QR_PASS_REVOKED), salvaguarda de replay (repetir respuesta o reintentar no reabre), respuesta idempotente sin doble auditoría y estricto Anti-IDOR (403). 14 nuevas pruebas pasando (6 contracts + 7 service + 1 controller), 139 acumuladas. Commit 3f0e0b2.
- **L9 (CM-QRP-008):** Implementado listado (GET /qr-passes/mine) y consulta de detalle (GET /qr-passes/:id) de pases propios. Anti-IDOR estricto (StudentB no ve lista ni detalle de StudentA), estados calculados dinámicamente con el reloj (now >= expiresAt es EXPIRED, REVOKED inmutable), paginación con totalPages y garantía categórica de no exposición de material secreto (assertPassHasNoSecretMaterial rechaza tokens, hashes, ciphertexts, nonces, tags y claves). 12 nuevas pruebas pasando (5 contracts + 6 service + 1 controller), 151 acumuladas. Commit 298bc3b.
- **L10 (CM-QRP-009):** Implementado endpoint GET /qr-passes/:id/image para servir imagen PNG del pase QR con cabeceras de no almacenamiento estrictas (Cache-Control: no-store, no-cache, must-revalidate, private; Pragma: no-cache; Expires: 0; Content-Type: image/png). Recuperación en nuevo login con exactamente el mismo token original descifrado con AES-256-GCM sin renovar token ni reiniciar expiración/TTL, Anti-IDOR estricto (403 Forbidden a StudentB), 410 Gone para pases revocados o expirados por reloj, y 503 ante indisponibilidad del motor criptográfico. 13 nuevas pruebas pasando (5 contracts + 7 service + 1 controller), 164 acumuladas.
