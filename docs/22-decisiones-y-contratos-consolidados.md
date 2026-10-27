# Decisiones y contratos consolidados — base operativa 1.2

Este suplemento define una base técnica propuesta para la demo académica y corrige contradicciones identificadas. Los contratos originales se conservan cuando son compatibles. Las decisiones pendientes permanecen abiertas; una recomendación no equivale a aprobación de alcance, clínica o tratamiento de datos. Todo DTO se materializa en OpenAPI y se verifica antes de integrar el flujo. Los nombres de tablas propuestos deben adaptarse sin duplicar entidades existentes.

## 1. Propósito y límites comunes

CampusMente combina evaluación estructurada orientativa, explicación determinista, recursos revisados, preparación para primera visita, ayuda prioritaria y pase QR voluntario, con administración minimizada y copiloto limitado. La atención presencial conserva registro manual, enfermería/triaje y psicología. El sistema no agenda, no diagnostica, no ordena atención ni sustituye la respuesta humana.

Toda función de producto requiere sesión en Fase 1, incluidas biblioteca y ayuda manual; no requieren evaluación previa. Cookies/health/bootstrap de infraestructura tienen excepciones acotadas. ADMIN no obtiene acceso a evaluaciones/fichas individuales por ser administrador. Una cuenta puede reunir roles únicamente mediante autorización explícita; las comprobaciones se hacen por operación y propiedad.

Fase 1 designa el alcance completo de los veinte documentos. F0–F11 designan bloques de construcción. Must/Should/Could y P0/P1/P2/P3 ordenan trabajo; no autorizan descartar requisitos. Todo estado de implementación empieza PLANIFICADO.

## 2. Decisiones pendientes y desbloqueo

| ID | Conflicto o dato faltante | Recomendación provisional para avanzar | Responsable y condición de cierre |
|---|---|---|---|
| DEC-P01 | RF-ADMIN-06 permite configurar vigencia; revisión 1.1 fija 7 d | Mantener7 d en demo de QR; diseñar política versionada para nuevos pases | Dueño del proyecto elige: a) plazo fijo y ajustar RF-ADMIN-06, o b) configurar nuevos pases y ajustar regla fija. No cerrar ADM008/009 hasta decisión; jamás modificar expiración de pases emitidos |
| DEC-P02 | Momento de detectar señal crítica en draft | Detectar dato crítico válido al guardar y al enviar, antes de procesamiento normal; guía fija independiente | Dueño del proyecto confirma comportamiento demo; profesional valida política para piloto. No inventar umbrales ni cerrar CRI002/EVA002 sin decisión registrada |
| DEC-P03 | Revocación general y lectura histórica propia | Bloquear nuevos tratamientos sujetos al consentimiento; revocar acceso compartido. Proponer permitir lectura/exportación propia previamente generada bajo sesión | Dueño del proyecto confirma política demo; responsable de datos confirma piloto. Documentar por finalidad y probar; revocar no equivale a borrar |
| DEC-P04 | Gemini Free Tier y entradas generales libres | Default demo: fixtures sintéticos/tareas y contexto general catalogado; no conectar salud real. Detector de PII/crisis complementa, no garantiza ausencia | Antes de proveedor real revisar términos vigentes, modelo y datos salientes con documentación oficial. Dueño confirma modo demo. Flujo real sensible bloqueado hasta validación responsable |
| ADR-018/019 | Hosting y correo externo no elegidos | Local con Docker y capturador de correo | CM-OPS-001 registra alternativa elegida; destino/credenciales/autorización necesarios solo para publicación externa |
| ADR-020 | Modelo/dimensión embeddings y umbral no fijados | Definir corpus sintético y comparar candidatos; no fijar 0.72 como certeza | CM-RAG-001/004 documentan elección vigente, dimensiones, corpus y calibración; mock no cierra integración real |
| VAL-CLINICA | Instrumentos, traducción, reglas y contenidos autorizados | Seeds sintéticos etiquetados y resultados demo | Responsable real confirma fuentes/licencias/versión/revisión antes de piloto; firma de agente no sustituye aprobación |
| VAL-INSTITUCIONAL | Contactos, horarios, roles y flujo reales | Datos ficticios claramente rotulados; sin números de emergencia inventados | UNSCH o responsable autorizado confirma fuente/fecha antes de uso real |
| VAL-DATOS | Retención, responsabilidades y términos operativos reales | Retenciones técnicas demo del apartado 8 | Responsable real valida para piloto; política demo no se presenta como obligación legal |

Registrar decisiones en `docs/decisiones/DEC-Pxx.md`: problema, alternativa elegida, motivo, responsable, fecha, fuentes, requisitos afectados, cambio contractual y pruebas. Si la decisión cambia alcance, actualizar RF/HU/matriz/tareas; no resolverla solamente editando código.

## 3. Convenciones API y autorización

UUID para recursos; timestamps ISO8601 UTC. Paginación de listas `{items,nextCursor}` con límite por defecto 20/máximo 100. DTO cerrado: campos desconocidos se rechazan. No admitir actor/rol/owner desde body como autoridad. Privados usan `Cache-Control: no-store`; no almacenar cuerpos sensibles en analítica, service worker o caché compartida.

Errores JSON: `{error:{code,message,requestId,fieldErrors?}}`. `fieldErrors` contiene nombres de campo y códigos, nunca respuestas personales originales. Semántica: 400 validación, 401 sesión, 403 permiso, 404 recurso privado inexistente/no propio, 409 revisión/estado/idempotencia, 410 expirado o revocado cuando el actor está autorizado para saberlo, 413 tamaño, 422 consentimiento/crisis, 429 cuota, 503 dependencia no disponible. No stacks o claves en respuesta. El cambio de error respecto del original se propaga al cliente/fixtures.

Crisis es variante especial 422: `{error:{code:"CRISIS_ROUTED",message,requestId},data:{outcome:"CRISIS",guidance:{protocolVersionId?,message,contacts,demo,contactValidation},assessmentId?}}`. La UI procesa esa variante antes del interceptor general. Si existe respuesta crítica válida, registrar señal mínima y guía; `assessmentId` solo existe si el procesamiento estructurado se completó y persistió de forma consistente. Un draft permanece draft; nunca devolver resultado ordinario como primera respuesta crítica.

POST/PUT/PATCH/DELETE autenticados por cookie verifican CSRF y Origin permitido. Bootstrap/preautenticación/login/reset tienen contexto CSRF acotado, protección de origen y cuota específicos. GET no escribe salvo efectos de auditoría técnica expresamente documentados; la consulta profesional que vincula un QR se mantiene en el endpoint de consulta mutante del contrato del documento 10. No usar comodín CORS con credenciales.

Edición por revisión: body contiene `expectedRevision`; actualización condicional incrementa revisión; conflicto 409 `REVISION_CONFLICT` sin sobreescribir cambios ajenos. Operaciones de transición se serializan/transaccionan. Identidad sesión/estado/rol/consentimiento se vuelve a comprobar en operaciones sensibles.

Idempotencia en envíos, creación QR, consulta/vinculación y marcado atención: key acotada por actor+operación, almacenar hash key/payload, estado/respuesta permitida y expiración de 24 h demo. Misma key/otro payload: 409. Reservar y persistir en misma transacción del efecto. No replay de datos sensibles sin autorización y estado actual; revocación prevalece sobre una respuesta anterior. No reciclar key para restaurar un pase.

## 4. Contratos complementarios concretos

Las rutas del documento 10 ya descritas se mantienen; las siguientes completan vacíos. Todas las escrituras incorporan controles del apartado 3. Los campos opcionales y límites se validan con schema compartido, no por convención informal.

| Ruta y permiso | Entrada | Salida / estados y negativos |
|---|---|---|
| POST `/auth/me/deactivation`; sesión del dueño | `{confirmed:true}` | 204 tras desactivar cuenta, invalidar sesiones y revocar pases activos/consultados. No permite desactivar otro usuario; operación transaccional y auditada |
| POST `/auth/me/deletion-requests`; dueño activo | `{confirmed:true}`; no texto clínico | 202 `{requestId,status:"PENDING",createdAt}`; una pendiente por usuario. No afirmar borrado físico por aceptar solicitud |
| GET `/auth/me/deletion-requests`; dueño | Sin body |200 lista propia `{id,status,createdAt,processedAt?,resultCode?}`. Estado PENDING/PROCESSING/COMPLETED/REQUIRES_REVIEW; COMPLETED requiere evidencia de tratamiento y política backups |
| POST `/auth/password-reset/confirm`; token válido | `{token,newPassword}` |204; consumir hash token con CAS y expirar sesiones en transacción;400 token inválido genérico; rate limit; no token en logs |
| POST `/assessment-drafts`; STUDENT+GENERAL_PRIVACY | `{instrumentCodes:["PHQ9","GAD7"]}`; únicamente instrumentos admitidos |201 `{id,revision,instrumentVersionIds,ruleVersionIds,answers:[],createdAt,updatedAt}`; seleccionar publicados vigentes.503 si catálogos no disponibles |
| GET `/assessment-drafts/:id`; dueño | UUID |200 detalle privado/versiones;404 ajeno; no recalificar historia |
| PATCH `/assessment-drafts/:id`; dueño+consentimiento | `{expectedRevision,answers:[{instrumentCode,itemCode,numericValue}],complementaryAnswers?}` |200 nueva revisión; parciales válidas permitidas;400 fuera de rango, 409 retiro de versión/revisión;422 crisis con guía según DEC-P02 |
| DELETE `/assessment-drafts/:id`; dueño | UUID |204; no elimina assessment procesado;404 ajeno |
| POST `/assessments`; dueño+consentimiento | `{draftId?,answers?,complementaryAnswers?}` y key | Si draftId: consumir snapshot del draft vigente. Sin draft: exigir respuestas completas y fijar versiones en transacción. No aceptar selección de umbral por cliente. Resultado/errores del documento 10 y variante 422; nunca mezclar versión de regla retirada silenciosamente |
| GET/PATCH `/preparation-sheets/:id`; dueño | PATCH `{expectedRevision,concerns?,questions?,goals?,selectedTopicIds?}` | Cada texto≤2000caracteres; topics del catálogo publicado, máximo 10 IDs, sin inferencia de PHQ.400 campos ajenos/tema no existente;409 revisión. Fuentes de actualizaciónLOCAL o plantillaLLM aprobada/confirmada |
| GET `/admin/metrics/export.csv`; ADMIN | mismos `from,to,metric,allowedFilters` del panel; periodo acotado |200 `text/csv`, filas agregadas/suprimidas, no-store; neutralizar fórmula (`=,+,-,@`, tab/CR) en celdas textuales;403 rol; 400 filtro no admitido; evento exportación |
| POST `/usage-events`; sesión | `{eventId,eventCode,resourceVersionId?,stepId?,occurredAt?}` |202 aceptado/duplicado sin duplicar conteo. Catálogo y referencias públicas/autorizadas; solo eventos cliente permitidos. Campos personales desconocidos400; tiempo servidor prevalece ante reloj arbitrario |
| GET/PUT `/admin/settings/:key`; ADMIN | PUT `{expectedRevision,value}`; key de lista permitida |200 whitelist typed/revisión, secreto nunca devuelto;409 CAS;400 clínico/secret/desconocido. TTL gates DEC-P01 |
| GET `/rule-configurations`, `/:id`; revisor | filtros estado/instrumento y paginación |200 metadatos/reglas autorizados; privados para rol revisor; no datos estudiantes |
| POST/PATCH `/rule-configurations[/:id]`; revisor | `{instrumentVersionId,rules,sourceReferences,validity,expectedRevision?}` |201 create/200 draft edit. Esquema por instrumento, referenciasversionadas; 400 reglas inconsistentes;409 no DRAFT/CAS |
| POST `/rule-configurations/:id/submit-review`, `/approve`, `/publish`, `/archive`; revisor | `{expectedRevision,reviewReference?}`; approve requiere evidencia y actor autorizado |200 estado;409 transición inválida; publish exige aprobado/vigente. Demo seed declara revisión SIMULADA, nunca aprobación profesional real |
| GET/POST/PATCH `/crisis-protocols[/:id]`; revisor | versión de mensaje/contactos/fuentes/vigencia, `expectedRevision` para edición | CRUD draft con límites; contacto contiene `{label,value?,validatedAt?,source?,demo}`; número no confirmado no se muestra como real |
| POST `/crisis-protocols/:id/submit-review`, `/approve`, `/publish`, `/archive`; revisor | revisión y evidencia | Igualworkflow versionado; protocolo publicado tiene respaldo fijo de runtime, aislado de Gemini/RAG |
| POST `/content/:rid/versions/:vid/submit-review`; editor | `{expectedRevision}` |200 IN_REVIEW;404 versión no pertenece recurso;409 transición/CAS |
| POST `/content/:resourceId/review`; revisor | `{versionId,expectedRevision,decision:"APPROVED"\|"CHANGES_REQUESTED"\|"REJECTED",reason?,reviewReference}` |200 decisión auditable; APPROVED→APPROVED; otras→DRAFT y aprobación nula. La ruta existente requiere versionId del recurso, revisión CAS y evidencia; no crear endpoint alternativo |
| GET `/qr-passes/:id/image`; dueño+consentimiento | UUID |200 PNG opaco no-store solo ACTIVE/CONSULTED vigentes;410 revocado/vencido;404 ajeno; ausencia clave: 503 seguro |

### 4.1. Google OIDC — contrato backend (GOOGLE-03)

Google admite únicamente correo verificado del dominio exacto `unsch.edu.pe`, sin subdominios. El registro JIT crea solo STUDENT activo; no acepta consentimientos ni altera la política de registro por contraseña. La identidad de acceso es `(provider, issuer, subject)`, nunca el correo. Una colisión de correo activo crea un pendiente de vinculación, **sin iniciar sesión ni vincular**; estados no activos se rechazan.

| Ruta Nest (prefijo público del proxy `/api`) | Contrato |
|---|---|
| GET `/auth/google/capability` | Público, `{available:boolean}`. Configuración ausente/parcial: false; nunca devuelve secretos |
| GET `/auth/google/start` | Público, cuota AUTH_LOGIN; 302 a Google y cookie temporal. No disponible/fallo de inicio: 503 genérico |
| GET `/auth/google/callback` | Público y `CsrfExempt`, excepción GET mutante acotada: consume estado/código OIDC de un solo uso y emite sesión o pendiente. No vincula por correo |
| GET `/auth/google/link/status` | Público; solo `{available,needsLogin,ready}`. Pendiente válido sin sesión: true/true/false. Dueño activo autenticado: true/false/true. Ausente, vencido, consumido, sesión de otro dueño o inactiva: false/false/false. Nunca correo, subject ni token |
| POST `/auth/google/link/confirm` | Sesión hidratada activa + CSRF + `{password:string}` (1–128 caracteres, DTO cerrado). Cuota AUTH_LOGIN: 5 intentos/15 min por usuario en memoria del proceso, sin bypass de crisis. Devuelve 200 `{success:true}`. Password incorrecto/pendiente inválido: 401 genérico; ausencia sesión: 401; CSRF/estado: 403; cuota: 429 |

Todas estas rutas usan `Cache-Control: no-store`. El callback devuelve 302 a destinos fijos del **origen configurado del callback**, sin confiar en Host, `returnTo` o redirecciones del cliente: `/login?google=error`, `/login?google=link-required`, o `/dashboard/student`, `/dashboard/psychologist`, `/dashboard/admin` según roles existentes (prioridad ADMIN, PSYCHOLOGIST, STUDENT). Sin configuración Google, el origen de error usa `FRONTEND_URL` validado; HTTPS o loopback HTTP fuera de producción. Los flags de login no transportan identidad ni tokens. El callback usa `Referrer-Policy: no-referrer`; sus errores de proveedor y los errores de guards/interceptors se capturan con un filtro acotado a esta ruta, sin enviar códigos ni excepciones al logger global.

Cookies temporales host-only, HttpOnly, SameSite=Lax, Secure en producción y máximo cinco minutos: `cm_google_transaction`, Path=`/api/auth/google/callback`; `cm_google_pending_link`, Path=`/api/auth/google/link` (recibida por status **y** confirm). El callback limpia ambas antes de resolver; confirm limpia pendiente solo al éxito. Las limpiezas conservan nombre/path/HttpOnly/SameSite/Secure originales. El proxy debe preservar Set-Cookie y exponer estas rutas en el mismo origen del frontend. La sesión `cm_session` continúa HttpOnly/SameSite=Strict; el cliente hidrata `/api/auth/me` en una petición posterior same-site, no depende de que Strict acompañe el salto desde Google.

Alta, identidad externa, sesión y auditoría mínima se persisten en una transacción; un conflicto único revierte el alta y solo permite releer la identidad real del proveedor, nunca autenticar por correo. Vincular exige contraseña fresca y dueño del pendiente igual al usuario de sesión; consumo e inserción de identidad son atómicos. El bloqueo condicional conserva correo almacenado, hash verificado, flag de contraseña y estado ACTIVE; una mutación concurrente de correo rechaza la vinculación antes de consumir el pendiente. La comparación con el correo verificado permanece normalizada. Al crear un pendiente se valida el correo institucional y se normaliza antes de persistirlo; al consumirlo se rechaza cualquier correo almacenado no canónico o corrupto antes de marcar el consumo, sin repararlo silenciosamente. Esta frontera cuenta con pruebas simuladas, no con cobertura de base de datos real. Conflicto/replay no reasigna subject a otro dueño. Se conservan hash y flag de contraseña de cuentas vinculadas. Cuentas OAuth-only guardan hash scrypt aleatorio irrecuperable y `passwordAuthEnabled=false`: login por contraseña falla genéricamente; solicitud de reset mantiene respuesta uniforme sin emitir token; ni un token antiguo puede cambiar contraseña/habilitar acceso, con elegibilidad revalidada dentro de la transacción. El reset confirma cambio de hash, consumo del token y revocación de sesiones en la misma transacción; un fallo de revocación revierte todos esos efectos. La auditoría de éxito se intenta únicamente después del commit, conservando la política existente de auditoría secundaria no bloqueante. Añadir contraseña a Google queda fuera de alcance.

El frontend está implementado y verificado independientemente: 32 pruebas de login y 75 del conjunto web aprobadas en jsdom con fetch simulado. Incluye disponibilidad, inicio de Google, errores de callback y vinculación explícita con contraseña fresca y CSRF. Las pruebas backend usan persistencia simulada y fixtures OIDC firmados. La migración `20261009180000_add_google_oidc_identities_and_transactions` permanece sin aplicar; siguen pendientes PostgreSQL/concurrencia real, navegador, proxy, consola Google y proveedor vivo. No se presenta Google como operativo ni el flujo completo como entregado.

#### Activación y comprobación autorizada

1. Crear en Google Cloud un cliente OAuth de tipo **Aplicación web** y registrar como URI de redirección autorizada exactamente el callback del frontend, con ruta `/api/auth/google/callback`. Para los defaults locales del repositorio: `http://localhost:3000/api/auth/google/callback` (web 3000, API 4000); en producción, usar el origen real del frontend con **HTTPS**. Debe coincidir con la configuración, sin query ni fragmento; no registrar la URL directa de Nest.
2. Configurar únicamente en el entorno privado del backend `GOOGLE_OIDC_CLIENT_ID`, `GOOGLE_OIDC_CLIENT_SECRET` y `GOOGLE_OIDC_REDIRECT_URI`, y **reiniciar la API** para cargar los cambios. No copiar credenciales al frontend, variables `NEXT_PUBLIC_*`, documentación ni chat. Configuración ausente o parcial mantiene `available=false`; disponibilidad no demuestra integración real.
3. Con autorización del responsable y la base de datos de destino confirmada, desplegar las migraciones pendientes mediante `pnpm db:migrate` desde la raíz: el script delega a `@campusmente/api` y ejecuta `prisma migrate deploy`. La migración Google es aditiva; el comando aplica todas las migraciones pendientes, no solo esta. No se ha ejecutado aquí. No usar `migrate dev`, `migrate reset` ni `db push` como procedimiento de producción.
4. Mantener el proxy Next de `/api/:path*` hacia la API en el **mismo origen del frontend**, preservando las cookies de petición y todos los encabezados `Set-Cookie`, incluidos sus atributos y paths. Verificarlo en navegador real: jsdom no acredita el proxy ni las cookies durante el retorno desde Google.
5. Probar el flujo vivo solo con una cuenta institucional de prueba autorizada, de correo verificado del dominio exacto `unsch.edu.pe` (sin subdominios). El alta crea STUDENT; una cuenta existente exige vinculación explícita, nunca automática por correo. El consentimiento real de las finalidades del producto sigue siendo un paso separado: autorizar Google no lo concede.

## 5. Persistencia y estados faltantes

| Entidad / restricción | Campos esenciales e invariantes |
|---|---|
| instrument_versions | instrumento, version, sourceReference, idioma, items/schema, status, vigencia, reviewReference. Publicado inmutable; no rellenar licencia por inferencia |
| assessment_drafts | dueño, revisión, respuestas parciales, instrumentVersionIds/ruleVersionIds, createdAt/updatedAt; FK versionada. Eliminable solo propio |
| assessment/result bindings | versión por instrumento y política crítica usada; score/range fuente explicable. Los históricos no se recalculan al publicar nuevas reglas |
| password_reset_tokens | userId, tokenHash UNIQUE, expiresAt, consumedAt, createdAt; consumo condicional atómico; jamás token plano |
| idempotency_records | actorId, operation, keyHash UNIQUE por actor y operación, payloadHash, status, authorizedResultReference, expiresAt; evitar copiar resumen a registro sin control de acceso |
| deletion_requests | userId, status, createdAt, processedAt, resultCode, policyVersion; trabajos reintentables y autorización en cada acción |
| usage_events / simulator_progress | eventId UNIQUE, código permitido, versión publicada/step, owner interno mínimo cuando necesario, timestamp; no texto o respuestas de salud. Progreso privado |
| qr_previews | dueño, selección explícita, sourceRefs/revisions, consentVersion, projection privada, hashproyección, expiry10 min, consumedAt; confirmar crea pase una sola vez |
| qr_passes | dueño, previewRef, policyVersion/issuedAt/expiresAt, tokenHash UNIQUE, ciphertext/keyId/nonce/tag, boundProfessionalId?, consultedAt?, attendedAt?, revokedAt?, status; no token en URL pública o logs |
| orientation_events | taskCode, promptVersionId opcional por bloqueo temprano, modelId?, sourceVersionIds, outcome, latency, requestId; nunca conversación completa |
| embedding_jobs/chunks | resourceVersionId, modelId/dimension, status,retries,dedupKey; archivar/publicación condicionan consulta incluso con índice atrasado |

Contenido y configuraciones: DRAFT→IN_REVIEW→APPROVED→PUBLISHED→ARCHIVED. Editar publicado exige nueva versión. Observación/rechazo devuelve DRAFT; cada decisión registrada. No borrar aprobación sin registrar transición. La separación de quien propone/quien aprueba para uso real debe definirse por responsables; demo registra revisión sintética identificable.

Preview no es estado del pase. Pase ACTIVE→CONSULTED al primer acceso profesional atómico; ACTIVE o CONSULTED→REVOKED o EXPIRED. El primer profesional queda vinculado; otro no obtiene resumen. El vinculado puede reabrir si permiso/consent/estado/tiempo vigentes. `attendedAt` registra declaración operativa, no terminal ni prueba de resultado clínico. Revocar/caducar impide reabrir y descargar imagen, aun con respuesta idempotente anterior. Invariantes garantizadas en DB y transacciones, no solo en UI.

## 6. Compartir y consultar QR

Ficha/evaluación son opcionales: compartir requiere al menos un campo permitido disponible y confirmación de preview. Sin assessment no hay ORIENTATION_LEVEL. Lista cerrada seleccionable: ORIENTATION_LEVEL (label orientativo aprobado), SELECTED_TOPICS (topics elegidos por dueño), CONCERNS, QUESTIONS, GOALS. Cada campo se resuelve desde fuente propia y revisión fijada. Nunca respuestas crudas PHQ/GAD, puntajes crudos o campos internos no seleccionados. El contrato original QR detalla límites adicionales y se conserva.

`POST /qr-passes` acepta autoridad `{previewId,confirmed:true}`; datos redundantes del cliente no alteran la proyección. Cambio de source/revisión/consentimiento o expiración: 409 PREVIEW_STALE; preview consumido se recupera por idempotencia, no produce nuevo pase. TTL provisional siete días desde emisión, no desde consulta/reintento. Caducidad se verifica contra reloj servidor en cada acceso; jobs no son autoridad única.

QR transporta token aleatorio opaco sin PII. Guardar hash para lookup y copia cifrada solo para recuperar imagen autorizada; clave fueraDB/frontend. Scan mediante permiso explícito profesional; frames no se suben/persisten. Alternativa imagen local o contenido ya decodificado. Token no se incluye en listado, analítica o logs; no proponer copia en texto como requisito de pantalla estudiantil.

## 7. Copiloto y contrato de salida

Seis únicos códigos: UNDERSTAND_ORIENTATION, KNOW_VISIT_PROCESS, PREPARE_VISIT, ORGANIZE_QUESTIONS, EXPLORE_RESOURCE, GUIDED_BASIC_EXERCISE. No alias ni conversación terapéutica abierta. Pipeline: sesión/consent/validación → señal crítica determinista → cuota/filtros → retrieval general publicado → payload permitido → Gemini → schema/filtros de salida/fuentes → UI. La prioridad crítica no depende de disponibilidad o cuota del proveedor.

SafeOrientationRequest contiene taskCode, contexto general catalogado, recursos publicados vigentes y fixtures sintéticos cuando corresponda; jamás serializar User/Assessment/ficha/crisis/token. Modo actual SINTETICO debe ser visible. Detector de PII no garantiza que un texto libre sea general; DEC-P04 define entradas permitidas antes de llamadas reales. No enviar texto de ficha editada para “mejorarlo” con Free Tier.

Salida discriminada: `{outcome:"SUCCESS",taskCode,text,sources:[{resourceId,versionId,title}],actions:[{code,targetId?}],mode:"MOCK"\|"GEMINI"}`; fuentes/acciones verificadas por servidor. FALLBACK agrega `reasonCode` y recursos/acciones seguros; CRISIS usa guía fija y cero llamadas. Bloqueo diagnóstico/medicación/inyección no devuelve respuestas prohibidas. Acción solo apunta a rutas propias permitidas; confirmar importación de plantilla a ficha antes de escribir. UI distingue mock/fallback/proveedor real.

## 8. Retención, métricas y verificación

Propuesta demo: preview 10 min, idempotencia 24 h, logs/auditoría técnica30 d, backups 7 d. Son supuestos técnicos de trabajo heredados/consolidados, no política legal. Ficha/evaluación se tratan por política y solicitudes; no prometer borrado si una copia restaurada puede reintroducirlo. Guardar tombstone/tratamiento de solicitudes compatible con restauración y validar su diseño. Piloto bloqueado hastaVAL003.

Métricas: catálogo estable de inicio/compleción evaluación, recursosconsultados, simulador, preparación, QRcreado/consultado/revocado/atendido y eventos LLM; definir denominador/ventana/únicos antes de gráficos. Conteo inicio una vez tanto draft como envío directo. Mínimo 10 usuarios distintos es criterio demo de supresión, no anonimato probado; suprimir residuales y restringir filtros/diferencias. Mismo algoritmo en CSV y UI. “Atendido” es registro del profesional, sin causalidad ni prueba de mejoría.

Rendimiento: congelar versiones/entorno/volumen/concurrencia/red; warmup documentado, mínimo100 muestras exploratorias por flujo, p50/p95/error-rate y datos brutos. Conservar límites RNF y señalar incumplimientos. No transformar ese experimento en garantía de escala real. Accesibilidad requiere teclado/lector y revisión además de automatización. Mocks no cierran Gemini/RAG reales. YAML no prueba CI verde. Cada PASS tiene ejecución, timestamp, versión y artefacto verificables.
