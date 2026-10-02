# CampusMente
## Especificación de API REST

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Especificación de API REST |
| **Código** | 10-API-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Contrato base entre Next.js y NestJS para Fase 1 |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Especificación inicial de endpoints, contratos, permisos y errores |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 1395–3068; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento define el contrato REST entre el frontend **Next.js** y el backend **NestJS** de CampusMente. Incluye convenciones, autenticación por sesiones/cookies, formato de respuestas, errores, permisos, endpoints, DTOs y reglas de seguridad.

La API permite implementar los flujos verticales definidos para Fase 1:

1. Registro, autenticación y consentimiento.
2. Evaluación PHQ-9/GAD-7 y resultado orientativo.
3. Crisis y recursos de ayuda.
4. Biblioteca, simulador y checklist.
5. Ficha, selección y pase QR.
6. Consulta profesional del QR.
7. Copiloto Gemini/RAG restringido.
8. Contenido, auditoría, métricas y administración.

> **Regla clínica:** ningún endpoint emite diagnóstico, receta tratamiento ni utiliza Gemini para decidir crisis, puntajes o clasificación orientativa.

---

# 2. Información general

| Elemento | Valor |
|---|---|
| Estilo | REST sobre HTTPS |
| Formato | JSON UTF-8 |
| Base URL local | `http://localhost:3001/api/v1` |
| Base URL demo | `https://api.<dominio-demo>/api/v1` |
| Frontend | Next.js (`http://localhost:3000` en desarrollo) |
| Backend | NestJS |
| Autenticación | Sesión server-side mediante cookie HttpOnly |
| Autorización | RBAC + ownership/policies en backend |
| Versionado | Prefijo `/api/v1` |
| Fecha/hora | ISO 8601 en UTC |
| IDs | UUID/CUID tratados como `string` |
| Documentación interactiva futura | OpenAPI/Swagger generado desde NestJS |

---

# 3. Principios del contrato

| ID | Principio | Aplicación |
|---|---|---|
| API-01 | Backend como fuente de verdad | Frontend no decide roles, crisis, puntajes ni autorización final. |
| API-02 | Seguridad por defecto | Rutas protegidas salvo aquellas marcadas como públicas. |
| API-03 | Datos mínimos | Cada endpoint devuelve solo campos necesarios para el actor/flujo. |
| API-04 | No diagnóstico | Resultados usan niveles orientativos y recomendaciones codificadas. |
| API-05 | Crisis primero | Respuestas críticas devuelven flujo de crisis; no se invoca LLM. |
| API-06 | QR opaco | Nunca exponer datos de salud mental dentro del código QR/token. |
| API-07 | LLM restringido | Endpoint LLM acepta tareas guiadas y aplica filtros antes/después de Gemini. |
| API-08 | Errores seguros | Nunca revelar secretos, stack traces, existencia de recursos ajenos o datos sensibles. |
| API-09 | Idempotencia sensible | Creación de evaluación/QR debe evitar duplicados por reintentos. |
| API-10 | Trazabilidad | Operaciones críticas generan eventos de auditoría mínimos. |

---

# 4. Autenticación, autorización y sesión

## 4.1 Sesión basada en cookie

El backend establece una cookie de sesión tras un inicio de sesión exitoso. La cookie debe configurarse como:

```http
Set-Cookie: cm_session=<opaque-session-token>;
  HttpOnly;
  Secure;
  SameSite=Lax;
  Path=/;
  Max-Age=<configurado>
```

En desarrollo sin HTTPS, `Secure` puede requerir configuración local controlada. En demo/producción deberá estar activado.

El frontend debe enviar credenciales al invocar la API:

```ts
fetch(`${API_URL}/api/v1/auth/login`, {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
});
```

## 4.2 Roles

| Código | Rol | Capacidades API principales |
|---|---|---|
| `STUDENT` | Estudiante | Evaluaciones propias, recursos, simulador, fichas y QR propios, orientación permitida. |
| `PSYCHOLOGIST` | Psicólogo autorizado | Consulta profesional de QR y recursos autorizados. |
| `CLINICAL_REVIEWER` | Revisor clínico | Contenido, reglas/protocolos aprobables y trazabilidad clínica permitida. |
| `ADMIN` | Administrador | Roles, métricas, auditoría, configuración e incidentes, sin datos sensibles individuales. |

## 4.3 Respuestas de autenticación

| Situación | HTTP | Código de error |
|---|---:|---|
| Sin sesión | 401 | `AUTHENTICATION_REQUIRED` |
| Sesión expirada/revocada | 401 | `SESSION_INVALID` |
| Rol insuficiente | 403 | `FORBIDDEN_ROLE` |
| Recurso de otro usuario | 404 o 403 | `RESOURCE_NOT_FOUND` o `OWNERSHIP_DENIED` |
| Cuenta suspendida/desactivada | 403 | `ACCOUNT_INACTIVE` |

Por privacidad, para recursos sensibles puede devolverse `404` en lugar de confirmar su existencia.

---

# 5. Formato común de respuestas

## 5.1 Respuesta exitosa

```json
{
  "data": {
    "id": "b9d8b3e7-7f14-4d6e-8d7e-7e2d2b8efb10"
  },
  "meta": {
    "requestId": "req_01HXYZ...",
    "timestamp": "2026-09-30T23:00:00.000Z"
  }
}
```

## 5.2 Respuesta paginada

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "totalPages": 0,
    "requestId": "req_01HXYZ...",
    "timestamp": "2026-09-30T23:00:00.000Z"
  }
}
```

## 5.3 Error normalizado

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Revisa los campos indicados.",
    "details": [
      {
        "field": "email",
        "code": "INVALID_EMAIL",
        "message": "Ingresa un correo válido."
      }
    ],
    "requestId": "req_01HXYZ..."
  }
}
```

## 5.4 Códigos de error estándar

| HTTP | Código | Uso |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | Payload inválido, rango inválido o transición no permitida. |
| 401 | `AUTHENTICATION_REQUIRED` | Falta sesión. |
| 401 | `SESSION_INVALID` | Sesión vencida/revocada. |
| 403 | `FORBIDDEN_ROLE` | Rol insuficiente. |
| 403 | `OWNERSHIP_DENIED` | Recurso no pertenece al usuario. |
| 404 | `RESOURCE_NOT_FOUND` | Recurso inexistente/no visible. |
| 409 | `CONFLICT` | Email duplicado, operación concurrente o estado incompatible. |
| 410 | `QR_PASS_EXPIRED` | Pase QR vencido. |
| 410 | `QR_PASS_REVOKED` | Pase QR revocado. |
| 422 | `CONSENT_REQUIRED` | Falta consentimiento vigente. |
| 422 | `CRISIS_ROUTED` | Se detectó señal crítica y se redirige a protocolo. |
| 429 | `RATE_LIMITED` | Límite de solicitudes excedido. |
| 502 | `LLM_PROVIDER_ERROR` | Error seguro del proveedor LLM. |
| 503 | `SERVICE_UNAVAILABLE` | Servicio no disponible; usar alternativa. |

---

# 6. Reglas transversales de solicitudes

## 6.1 Encabezados recomendados

```http
Content-Type: application/json
Accept: application/json
X-Request-Id: <opcional-generado-cliente>
Idempotency-Key: <requerido-en-operaciones-definidas>
X-CSRF-Token: <token requerido en escrituras con cookie de sesión>
```

## 6.2 Idempotencia

Las siguientes operaciones deben admitir `Idempotency-Key` para evitar duplicación por reintentos:

| Endpoint | Motivo |
|---|---|
| `POST /assessments` | Evita procesar/enviar la misma evaluación dos veces. |
| `POST /qr-passes` | Evita emitir múltiples pases ante doble clic/reintento. |
| `POST /professional/qr-passes/consult` | Evita duplicar eventos y respeta vinculación, vigencia y autorización actual. |
| `POST /content/{id}/publish` | Evita publicación duplicada. |

## 6.3 Límites de carga

| Recurso | Límite inicial propuesto |
|---|---:|
| Nombre/título | 120–200 caracteres según DTO |
| Campos de ficha | 2, 000 caracteres por campo en Fase 1 |
| Texto de tarea LLM | 1, 000 caracteres máximo antes de filtro |
| Checklist item | 500 caracteres |
| Recurso de contenido | Validación por rol/administración; límite configurable |
| Página | Máximo 100 elementos; 20 por defecto |

## 6.4 Campos sensibles prohibidos en payload LLM

El endpoint de orientación no debe aceptar ni reenviar intencionalmente:

- nombre, correo, código de estudiante o identificadores;
- respuestas crudas PHQ-9/GAD-7;
- puntajes/resultados individuales reales;
- token QR o contenido de QR;
- texto libre personal real de ficha/checklist;
- eventos de crisis;
- secretos técnicos.

---

# 7. Endpoints de autenticación y perfil

## 7.1 `POST /auth/register`

Crea una cuenta de estudiante.

**Acceso:** público.  
**Rate limit:** estricto por IP/correo.  
**Auditoría:** creación de cuenta.

### Request

```json
{
  "displayName": "Estudiante Demo",
  "email": "estudiante.demo@example.test",
  "password": "UnaClaveSegura123!"
}
```

### Validaciones

| Campo | Reglas |
|---|---|
| `displayName` | Requerido; 2–120 caracteres; texto seguro. |
| `email` | Requerido; formato válido; normalizar minúsculas; único. |
| `password` | Requerido; política definida; nunca retornar ni registrar. |

### Respuesta `201`

```json
{
  "data": {
    "id": "usr_...",
    "email": "estudiante.demo@example.test",
    "displayName": "Estudiante Demo",
    "status": "ACTIVE",
    "roles": ["STUDENT"],
    "nextAction": "ACCEPT_CONSENT"
  },
  "meta": {
    "requestId": "req_...",
    "timestamp": "2026-09-30T23:00:00.000Z"
  }
}
```

### Errores

- `409 CONFLICT` / `EMAIL_ALREADY_REGISTERED`
- `400 VALIDATION_ERROR`
- `429 RATE_LIMITED`

---

## 7.2 `POST /auth/login`

Inicia una sesión y establece cookie HttpOnly.

**Acceso:** público.  
**Rate limit:** estricto.  
**Auditoría:** inicio exitoso/fallido relevante.

### Request

```json
{
  "email": "estudiante.demo@example.test",
  "password": "UnaClaveSegura123!"
}
```

### Respuesta `200`

```json
{
  "data": {
    "user": {
      "id": "usr_...",
      "displayName": "Estudiante Demo",
      "roles": ["STUDENT"],
      "status": "ACTIVE"
    },
    "session": {
      "expiresAt": "2026-10-07T23:00:00.000Z"
    }
  },
  "meta": {
    "requestId": "req_...",
    "timestamp": "2026-09-30T23:00:00.000Z"
  }
}
```

### Errores

- `401 INVALID_CREDENTIALS` con mensaje genérico.
- `403 ACCOUNT_INACTIVE`.
- `429 RATE_LIMITED`.

---

## 7.3 `POST /auth/logout`

Invalida sesión actual y elimina/vence cookie.

**Acceso:** autenticado.

### Respuesta `204`

Sin cuerpo de respuesta.

---

## 7.4 `GET /auth/me`

Obtiene información mínima del usuario autenticado y sus permisos funcionales.

**Acceso:** autenticado.

### Respuesta `200`

```json
{
  "data": {
    "id": "usr_...",
    "displayName": "Estudiante Demo",
    "email": "estudiante.demo@example.test",
    "roles": ["STUDENT"],
    "status": "ACTIVE",
    "consent": {
      "generalAccepted": true,
      "llmAccepted": false,
      "qrSharingAccepted": true
    }
  },
  "meta": {
    "requestId": "req_...",
    "timestamp": "2026-09-30T23:00:00.000Z"
  }
}
```

---

## 7.5 `POST /auth/password-recovery/request`

Solicita recuperación. Siempre devuelve respuesta genérica para no enumerar cuentas.

**Acceso:** público.  
**Fase:** Should/P2.

### Request

```json
{ "email": "estudiante.demo@example.test" }
```

### Respuesta `202`

```json
{
  "data": {
    "message": "Si el correo está registrado, recibirás instrucciones para continuar."
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

---

# 8. Endpoints de consentimiento

## 8.1 `GET /consents/current`

Obtiene versiones vigentes de consentimiento aplicables al usuario.

**Acceso:** autenticado.

### Respuesta `200`

```json
{
  "data": [
    {
      "code": "GENERAL_PRIVACY",
      "version": "1.0",
      "contentMarkdown": "...",
      "accepted": true,
      "acceptedAt": "2026-09-30T20:00:00.000Z",
      "requiredFor": ["ASSESSMENT", "QR"]
    },
    {
      "code": "LLM_LIMITS",
      "version": "1.0",
      "contentMarkdown": "...",
      "accepted": false,
      "requiredFor": ["ORIENTATION_LLM"]
    }
  ],
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 8.2 `POST /consents/accept`

Acepta una versión específica.

**Acceso:** `STUDENT` autenticado.

### Request

```json
{
  "consentCode": "GENERAL_PRIVACY",
  "version": "1.0"
}
```

### Respuesta `201`

```json
{
  "data": {
    "consentCode": "GENERAL_PRIVACY",
    "version": "1.0",
    "status": "ACCEPTED",
    "acceptedAt": "2026-09-30T23:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 8.3 `POST /consents/revoke`

Revoca consentimiento para uso futuro cuando la política lo permita.

**Acceso:** `STUDENT` autenticado.

### Request

```json
{
  "consentCode": "QR_SHARING"
}
```

### Respuesta `200`

```json
{
  "data": {
    "consentCode": "QR_SHARING",
    "status": "REVOKED",
    "revokedAt": "2026-09-30T23:00:00.000Z",
    "effects": ["ACTIVE_QR_PASSES_REVOKED"]
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

---

# 9. Endpoints de evaluación y detección

## 9.1 `GET /instruments/active`

Obtiene instrumentos activos e ítems visibles para iniciar evaluación.

**Acceso:** `STUDENT` autenticado con consentimiento general vigente.

### Parámetros query

| Parámetro | Tipo | Ejemplo | Uso |
|---|---|---|---|
| `codes` | string opcional | `PHQ9,GAD7` | Filtrar instrumentos. |

### Respuesta `200`

```json
{
  "data": [
    {
      "code": "PHQ9",
      "version": "1.0",
      "name": "Cuestionario PHQ-9",
      "items": [
        {
          "itemCode": "PHQ9_Q01",
          "displayOrder": 1,
          "questionText": "[texto autorizado]",
          "required": true,
          "options": [
            { "value": 0, "label": "Nunca" },
            { "value": 1, "label": "Varios días" }
          ]
        }
      ]
    }
  ],
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 9.2 `POST /assessments`

Crea, valida y procesa una evaluación completa. El backend calcula puntajes y prioriza crisis.

**Acceso:** `STUDENT` autenticado; consentimiento general vigente.  
**Idempotencia:** requerida.  
**Rate limit:** moderado.  
**Auditoría:** evaluación procesada y, si aplica, crisis.

### Request

```json
{
  "assessmentType": "INITIAL",
  "answers": [
    { "instrumentCode": "PHQ9", "itemCode": "PHQ9_Q01", "numericValue": 1 },
    { "instrumentCode": "GAD7", "itemCode": "GAD7_Q01", "numericValue": 2 },
    { "instrumentCode": "COMPLEMENTARY_WELLBEING", "itemCode": "SLEEP_01", "optionCode": "LOW" }
  ]
}
```

### Validaciones

- Todos los ítems requeridos del instrumento activo deben estar presentes.
- `numericValue` debe estar dentro del rango del ítem.
- No se aceptan ítems duplicados en la misma solicitud.
- Preguntas complementarias pueden incluir `preferNotToAnswer: true` según catálogo.
- El backend ignora/califica como inválidos campos no permitidos.

### Respuesta `201` — resultado ordinario

```json
{
  "data": {
    "assessmentId": "asm_...",
    "status": "PROCESSED",
    "result": {
      "isDiagnostic": false,
      "message": "Este resultado es orientativo y no reemplaza una evaluación profesional.",
      "summaries": [
        {
          "instrumentCode": "PHQ9",
          "orientationLevel": "MILD",
          "recommendationCode": "SELF_HELP_AND_MONITORING",
          "explanation": "Tus respuestas muestran señales que pueden beneficiarse de recursos y seguimiento voluntario."
        },
        {
          "instrumentCode": "GAD7",
          "orientationLevel": "MODERATE",
          "recommendationCode": "CONSIDER_PSYCHOLOGY_SERVICE",
          "explanation": "Tus respuestas indican que podría ser útil conversar con un profesional."
        }
      ],
      "nextActions": [
        "OPEN_SIMULATOR",
        "OPEN_RESOURCES",
        "CREATE_PREPARATION_SHEET"
      ]
    }
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

### Respuesta `422` — crisis encaminada

```json
{
  "error": {
    "code": "CRISIS_ROUTED",
    "message": "Detectamos una respuesta que requiere priorizar ayuda humana inmediata.",
    "details": [],
    "requestId": "req_..."
  },
  "data": {
    "crisis": {
      "protocolCode": "CRISIS_DEFAULT",
      "title": "Busca apoyo humano inmediato",
      "messageMarkdown": "[mensaje validado]",
      "contacts": [
        {
          "label": "Contacto validado",
          "type": "PHONE",
          "value": "[configurar antes de uso real]"
        }
      ],
      "isDiagnostic": false
    }
  }
}
```

> En NestJS se puede modelar esta respuesta mediante una excepción de dominio controlada que preserve HTTP `422` y devuelva un payload de crisis sin exponer la regla interna exacta.

## 9.3 `GET /assessments/mine`

Lista evaluaciones propias paginadas.

**Acceso:** `STUDENT` autenticado.

### Respuesta `200`

```json
{
  "data": [
    {
      "id": "asm_...",
      "status": "PROCESSED",
      "startedAt": "2026-09-30T20:00:00.000Z",
      "processedAt": "2026-09-30T20:05:00.000Z",
      "summaryLevels": [
        { "instrumentCode": "PHQ9", "orientationLevel": "MILD" },
        { "instrumentCode": "GAD7", "orientationLevel": "MODERATE" }
      ]
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

## 9.4 `GET /assessments/:assessmentId`

Obtiene una evaluación propia y resultados orientativos.

**Acceso:** `STUDENT` propietario.  
**Seguridad:** ownership obligatorio; devolver `404` ante recurso ajeno si la política lo requiere.

---

# 10. Endpoints de crisis

## 10.1 `GET /crisis/guidance`

Permite abrir voluntariamente la ruta de ayuda urgente sin completar evaluación.

**Acceso:** autenticado. Esta versión no permite uso público sin sesión.  
**Dependencia:** protocolo publicado/validado.

### Respuesta `200`

```json
{
  "data": {
    "protocolCode": "CRISIS_DEFAULT",
    "title": "Si necesitas ayuda urgente",
    "messageMarkdown": "[mensaje validado y no diagnóstico]",
    "contacts": [
      {
        "label": "Servicio validado",
        "type": "IN_PERSON",
        "value": "[ubicación/contacto validado]"
      }
    ],
    "reviewedAt": "2026-09-30T00:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 10.2 `POST /crisis/acknowledgements`

Registra de forma mínima que una persona visualizó la guía, si la política de privacidad lo permite.

**Acceso:** estudiante autenticado.  
**Fase:** Should/P1.  
**No incluye:** narrativa ni confirmación de estado clínico.

### Request

```json
{ "protocolCode": "CRISIS_DEFAULT" }
```

### Respuesta `201`

```json
{
  "data": {
    "status": "ACKNOWLEDGED",
    "recordedAt": "2026-09-30T23:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

---

# 11. Endpoints de biblioteca, simulador y checklist

## 11.1 `GET /resources`

Lista contenido publicado y vigente.

**Acceso:** autenticado.  
**Query:** `category`, `type`, `q`, `page`, `pageSize`.

### Respuesta `200`

```json
{
  "data": [
    {
      "slug": "preparar-primera-visita",
      "title": "Cómo prepararte para tu primera visita",
      "summary": "Información para conocer el proceso.",
      "category": "FIRST_VISIT",
      "type": "ARTICLE",
      "reviewedAt": "2026-09-30T00:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

## 11.2 `GET /resources/:slug`

Obtiene una versión publicada/vigente de un recurso.

**Acceso:** autenticado.

### Respuesta `200`

```json
{
  "data": {
    "slug": "preparar-primera-visita",
    "title": "Cómo prepararte para tu primera visita",
    "bodyMarkdown": "...",
    "category": "FIRST_VISIT",
    "sourceReference": "[fuente aprobada]",
    "version": 1,
    "reviewedAt": "2026-09-30T00:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 11.3 `GET /simulator/stages`

Obtiene el recorrido publicado del simulador.

**Acceso:** autenticado.

### Respuesta `200`

```json
{
  "data": [
    {
      "code": "REGISTRATION",
      "title": "Registro presencial",
      "descriptionMarkdown": "[contenido validado]",
      "displayOrder": 1,
      "scenarios": [
        {
          "code": "EMBARRASSMENT_REQUESTING_HELP",
          "title": "Me da vergüenza solicitar ayuda",
          "guidanceMarkdown": "[orientación aprobada]",
          "suggestedPhrase": "[frase opcional]"
        }
      ]
    }
  ],
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 11.4 `POST /checklists`

Crea checklist privada.

**Acceso:** `STUDENT` autenticado.

### Request

```json
{
  "title": "Preparación para mi visita",
  "items": [
    { "text": "Anotar mis preguntas", "isCompleted": false },
    { "text": "Revisar ubicación del servicio", "isCompleted": false }
  ]
}
```

### Respuesta `201`

```json
{
  "data": {
    "id": "chk_...",
    "title": "Preparación para mi visita",
    "items": [
      { "id": "chki_...", "text": "Anotar mis preguntas", "isCompleted": false }
    ]
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 11.5 `PATCH /checklists/:checklistId`

Actualiza checklist propia y sus ítems permitidos.

**Acceso:** `STUDENT` propietario.

## 11.6 `DELETE /checklists/:checklistId`

Archiva/elimina lógicamente checklist propia según política.

**Acceso:** `STUDENT` propietario.

---

# 12. Endpoints de ficha de preparación y QR

## 12.1 `POST /preparation-sheets`

Crea ficha privada.

**Acceso:** `STUDENT` autenticado.

### Request

```json
{
  "title": "Lo que deseo conversar",
  "concernsText": "Texto de demostración ficticio.",
  "durationText": "Dos semanas aproximadamente.",
  "impactText": "Dificultad para concentrarme en tareas.",
  "questionsText": "¿Cómo funciona el seguimiento?",
  "goalsText": "Quiero conocer opciones de apoyo."
}
```

### Respuesta `201`

```json
{
  "data": {
    "id": "sheet_...",
    "title": "Lo que deseo conversar",
    "source": "MANUAL",
    "status": "ACTIVE",
    "createdAt": "2026-09-30T23:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 12.2 `GET /preparation-sheets/mine`

Lista fichas privadas del estudiante.

**Acceso:** `STUDENT` autenticado.

## 12.3 `GET /preparation-sheets/:sheetId`

Consulta ficha propia.

**Acceso:** `STUDENT` propietario.

## 12.4 `PATCH /preparation-sheets/:sheetId`

Actualiza ficha propia.

**Acceso:** `STUDENT` propietario.

## 12.5 `DELETE /preparation-sheets/:sheetId`

Elimina/archiva ficha propia conforme a política.

**Acceso:** `STUDENT` propietario.

## 12.6 `POST /qr-passes/preview`

Construye y persiste una vista previa privada con caducidad de diez minutos. No genera QR todavía; devuelve previewId, versiones de origen y expiresAt.

**Acceso:** `STUDENT` autenticado; consentimiento QR vigente.

### Request

```json
{
  "preparationSheetId": "sheet_...",
  "selectedFields": [
    "ORIENTATION_LEVEL",
    "CONCERNS",
    "QUESTIONS",
    "GOALS"
  ],
  "assessmentId": "asm_..."
}
```

### Respuesta `200`

```json
{
  "data": {
    "previewId": "uuid_de_preview",
    "expiresAt": "2026-09-30T23:10:00.000Z",
    "preview": {
      "fields": [
        { "code": "ORIENTATION_LEVEL", "label": "Resultado orientativo", "value": "Señales moderadas" },
        { "code": "CONCERNS", "label": "Lo que deseo conversar", "value": "Texto de demostración ficticio." },
        { "code": "QUESTIONS", "label": "Preguntas", "value": "¿Cómo funciona el seguimiento?" }
      ],
      "warnings": [
        "El QR no es una cita ni reemplaza el registro presencial.",
        "Solo un psicólogo autorizado podrá consultar este resumen mientras esté vigente."
      ]
    }
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

### Reglas

- `selectedFields` debe tener al menos un campo permitido.
- No se permiten `RAW_ANSWERS`, `LLM_HISTORY`, `EMAIL`, `TOKEN`, `PASSWORD` ni otros campos prohibidos.
- El endpoint valida propiedad de `sheetId`/`assessmentId`.

## 12.7 `POST /qr-passes`

Crea un pase QR temporal después de que el estudiante aprobó la vista previa.

**Acceso:** `STUDENT` autenticado; consentimiento QR vigente.  
**Idempotencia:** requerida.  
**Auditoría:** creación de pase.

### Request

```json
{
  "previewId": "uuid_de_preview",
  "confirmed": true
}
```

### Respuesta `201`

```json
{
  "data": {
    "id": "qrp_...",
    "status": "ACTIVE",
    "expiresAt": "2026-10-07T23:00:00.000Z",
    "qr": {
      "format": "PNG_BASE64_OR_SECURE_URL",
      "value": "data:image/png;base64,..."
    },
    "sharingSummary": {
      "fieldCount": 3,
      "previewMatchesConfirmation": true
    },
    "instructions": [
      "Realiza primero el registro presencial obligatorio de la universidad.",
      "Puedes mostrar este QR voluntariamente al psicólogo autorizado."
    ]
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

**Importante:** `qr.value` representa la imagen QR y nunca se registra en logs. El propietario puede recuperarla con GET /qr-passes/:qrPassId/image. El ingreso manual profesional admite decodificar esa imagen con consentimiento del estudiante; el backend no muestra el token como campo separado en listados, detalles o logs.

## 12.8 `GET /qr-passes/mine`

Lista pases propios sin exponer token.

**Acceso:** `STUDENT` autenticado.

### Respuesta `200`

```json
{
  "data": [
    {
      "id": "qrp_...",
      "status": "ACTIVE",
      "createdAt": "2026-09-30T23:00:00.000Z",
      "expiresAt": "2026-10-07T23:00:00.000Z",
      "consultedAt": null,
      "sharedFieldCount": 4
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

## 12.9 `GET /qr-passes/:qrPassId`

Obtiene estado y vista previa propia de un pase. No devuelve token original.

**Acceso:** `STUDENT` propietario.

## 12.10 `POST /qr-passes/:qrPassId/revoke`

Revoca un pase ACTIVE o CONSULTED para impedir accesos futuros.

**Acceso:** `STUDENT` propietario.  
**Auditoría:** revocación.  
**Idempotencia:** recomendada.

### Respuesta `200`

```json
{
  "data": {
    "id": "qrp_...",
    "status": "REVOKED",
    "revokedAt": "2026-09-30T23:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

---

# 13. Endpoints del panel profesional

## 13.1 `POST /professional/qr-passes/consult`

Valida y consulta un pase presentado voluntariamente.

**Acceso:** `PSYCHOLOGIST` autenticado.  
**Idempotencia:** requerida; comprobar autorización actual antes de cualquier replay sensible.  
**Auditoría:** intento/consulta.  
**Rate limit:** estricto para evitar enumeración.

### Request

```json
{
  "qrToken": "token_opaco_obtenido_al_escanear_el_qr"
}
```

### Respuesta `200`

```json
{
  "data": {
    "pass": {
      "id": "qrp_...",
      "status": "CONSULTED",
      "createdAt": "2026-09-30T23:00:00.000Z",
      "expiresAt": "2026-10-07T23:00:00.000Z",
      "notice": "Este resumen es orientativo y fue compartido voluntariamente; no reemplaza la entrevista profesional."
    },
    "sharedSummary": [
      { "label": "Resultado orientativo", "value": "Señales moderadas" },
      { "label": "Lo que desea conversar", "value": "Texto autorizado por estudiante." },
      { "label": "Preguntas", "value": "¿Cómo funciona el seguimiento?" }
    ]
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

### Respuesta cuando no se puede consultar

| Condición | HTTP | Código | Mensaje público |
|---|---:|---|---|
| Token inexistente/manipulado | 404 | `RESOURCE_NOT_FOUND` | “No se pudo consultar el pase.” |
| QR vencido | 410 | `QR_PASS_EXPIRED` | “Este pase ya no está vigente.” |
| QR revocado | 410 | `QR_PASS_REVOKED` | “Este pase ya no está disponible.” |
| Rol no permitido | 403 | `FORBIDDEN_ROLE` | “No tienes permiso para esta acción.” |
| Pase vinculado a otro psicólogo | 403 | `QR_BOUND_TO_OTHER_PROFESSIONAL` | “No tienes autorización para consultar este pase.” |

## 13.2 `POST /professional/qr-passes/:qrPassId/mark-attended`

Marca opcionalmente que el resumen fue utilizado durante atención; no registra diagnóstico ni notas clínicas.

**Acceso:** `PSYCHOLOGIST` que consultó el pase, según política.

### Request

```json
{ "attended": true }
```

### Respuesta `200`

```json
{
  "data": {
    "id": "qrp_...",
    "status": "CONSULTED",
    "attendedAt": "2026-09-30T23:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

---

# 14. Endpoint de orientación LLM/RAG

## 14.1 `POST /orientation/tasks/:taskCode`

Ejecuta una tarea guiada de orientación. El backend filtra entrada, detecta crisis, recupera contenido aprobado, llama a Gemini si procede y filtra la salida.

**Acceso:** `STUDENT` autenticado; consentimiento LLM vigente.  
**Rate limit:** estricto por usuario/sesión.  
**Auditoría:** telemetría mínima; no guardar texto completo por defecto.

### Tareas previstas

| `taskCode` | Propósito permitido |
|---|---|
| `UNDERSTAND_ORIENTATION` | Explicar el significado general de niveles orientativos usando datos sintéticos/plantillas aprobadas. |
| `KNOW_VISIT_PROCESS` | Explicar el proceso presencial validado. |
| `PREPARE_VISIT` | Ayudar a estructurar una ficha mediante plantilla, sin enviar texto personal real al proveedor gratuito. |
| `ORGANIZE_QUESTIONS` | Proponer estructura de preguntas generales. |
| `EXPLORE_RESOURCE` | Explicar recurso aprobado. |
| `GUIDED_BASIC_EXERCISE` | Guiar ejercicio informativo aprobado. |

### Request

```json
{
  "input": "Quiero saber cómo prepararme para la primera visita.",
  "context": {
    "resourceSlug": "preparar-primera-visita"
  }
}
```

### Respuesta `200` — orientación permitida

```json
{
  "data": {
    "taskCode": "PREPARE_VISIT",
    "response": {
      "textMarkdown": "Puedes organizar una ficha con estas secciones...",
      "isDiagnostic": false,
      "sources": [
        {
          "resourceSlug": "preparar-primera-visita",
          "title": "Cómo prepararte para tu primera visita",
          "version": 1
        }
      ],
      "nextActions": ["OPEN_PREPARATION_SHEET", "OPEN_SIMULATOR"]
    }
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

### Respuesta `422` — crisis encaminada

El payload sigue el contrato de `CRISIS_ROUTED` definido en `POST /assessments`. Gemini no debe invocarse.

### Respuesta `200` — fallback por proveedor no disponible

```json
{
  "data": {
    "taskCode": "PREPARE_VISIT",
    "response": {
      "mode": "FALLBACK",
      "textMarkdown": "El asistente no está disponible en este momento. Puedes usar la ficha manual y revisar estos recursos.",
      "sources": [
        {
          "resourceSlug": "preparar-primera-visita",
          "title": "Cómo prepararte para tu primera visita",
          "version": 1
        }
      ],
      "nextActions": ["OPEN_PREPARATION_SHEET", "OPEN_SIMULATOR", "OPEN_RESOURCES"]
    }
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

### Reglas obligatorias

- Si la entrada contiene señal crítica, responder crisis y no invocar Gemini.
- Si incluye identificadores/sensibles según política, bloquear o derivar a flujo manual; no reenviar a Gemini.
- Si solicita diagnóstico, medicación, terapia autónoma, revelación de prompt o cambio de reglas, responder límite seguro.
- Si no hay contenido aprobado suficiente, no inventar información clínica; ofrecer recursos/ayuda profesional.
- La API key se usa solo en backend.

---

# 15. Endpoints de contenido y revisión clínica

## 15.1 `POST /content`

Crea un recurso en borrador.

**Acceso:** `CLINICAL_REVIEWER` o rol autorizado de edición.

### Request

```json
{
  "slug": "manejo-estres-demo",
  "category": "STRESS",
  "resourceType": "ARTICLE",
  "title": "Recurso de demostración sobre estrés",
  "summary": "Resumen de demostración.",
  "bodyMarkdown": "Contenido de demostración...",
  "sourceReference": "Fuente por validar"
}
```

### Respuesta `201`

```json
{
  "data": {
    "resourceId": "cnt_...",
    "versionId": "cntv_...",
    "status": "DRAFT"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 15.2 `GET /content`

Lista contenido administrativo según permisos y estado.

**Acceso:** `CLINICAL_REVIEWER` / `ADMIN` con permiso.

## 15.3 `GET /content/:resourceId`

Consulta recurso y versiones permitidas.

**Acceso:** rol de revisión/administración autorizado.

## 15.4 `POST /content/:resourceId/review`

Registra revisión clínica.

**Acceso:** `CLINICAL_REVIEWER`.

### Request

```json
{
  "versionId": "cntv_...",
  "decision": "APPROVED",
  "comments": "Contenido revisado para demostración."
}
```

### Respuesta `200`

```json
{
  "data": {
    "versionId": "cntv_...",
    "status": "APPROVED",
    "reviewedAt": "2026-09-30T23:00:00.000Z"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 15.5 `POST /content/:resourceId/publish`

Publica versión aprobada e inicia/encola indexación RAG.

**Acceso:** `CLINICAL_REVIEWER` autorizado.  
**Idempotencia:** requerida.

### Request

```json
{ "versionId": "cntv_..." }
```

### Respuesta `200`

```json
{
  "data": {
    "resourceId": "cnt_...",
    "versionId": "cntv_...",
    "status": "PUBLISHED",
    "ragIndexing": "PENDING_OR_COMPLETED"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 15.6 `POST /content/:resourceId/archive`

Archiva contenido, lo oculta de biblioteca y lo excluye de RAG.

**Acceso:** `CLINICAL_REVIEWER` autorizado.

---

# 16. Endpoints administrativos

## 16.1 `GET /admin/users`

Lista cuentas con información administrativa mínima.

**Acceso:** `ADMIN`.

**Campos permitidos:** id, displayName, email, status, roles, fechas administrativas.  
**Campos prohibidos:** evaluaciones, resultados, fichas, QR compartido, texto LLM.

## 16.2 `PATCH /admin/users/:userId/status`

Suspende/reactiva/desactiva cuenta.

**Acceso:** `ADMIN`.

### Request

```json
{ "status": "SUSPENDED", "reasonCode": "DEMO_ADMIN_ACTION" }
```

## 16.3 `POST /admin/users/:userId/roles`

Asigna un rol autorizado.

**Acceso:** `ADMIN`.

### Request

```json
{ "roleCode": "PSYCHOLOGIST" }
```

## 16.4 `DELETE /admin/users/:userId/roles/:roleCode`

Revoca un rol, sujeto a políticas de seguridad.

**Acceso:** `ADMIN`.

## 16.5 `GET /admin/metrics`

Obtiene métricas agregadas, sin identificadores individuales.

**Acceso:** `ADMIN`.

### Query

```text
?from=2026-09-01T00:00:00Z&to=2026-09-30T23:59:59Z
```

### Respuesta `200`

```json
{
  "data": {
    "period": {
      "from": "2026-09-01T00:00:00.000Z",
      "to": "2026-09-30T23:59:59.000Z"
    },
    "metrics": {
      "assessmentsStarted": 12,
      "assessmentsCompleted": 10,
      "simulatorSessions": 9,
      "qrPassesGenerated": 4,
      "qrPassesConsulted": 2,
      "llmRequests": 8,
      "llmBlockedRequests": 1
    },
    "disclaimer": "Las métricas son agregadas y no representan diagnósticos poblacionales."
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-09-30T23:00:00.000Z" }
}
```

## 16.6 `GET /admin/audit-events`

Lista eventos auditables minimizados.

**Acceso:** `ADMIN` autorizado.  
**Query:** `from`, `to`, `eventType`, `actorId`, `page`, `pageSize`.

### Respuesta `200`

```json
{
  "data": [
    {
      "id": "aud_...",
      "eventType": "QR_PASS_CONSULTED",
      "entityType": "QrPass",
      "outcome": "SUCCESS",
      "createdAt": "2026-09-30T23:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

## 16.7 `GET /admin/incidents`

Lista incidentes técnicos.

**Acceso:** `ADMIN`.

## 16.8 `POST /admin/incidents`

Crea incidente técnico sin datos clínicos personales.

**Acceso:** `ADMIN`.

## 16.9 `PATCH /admin/incidents/:incidentId`

Actualiza estado/asignación de incidente.

**Acceso:** `ADMIN`.

## 16.10 `GET /admin/settings/:key`

Obtiene configuración operativa permitida.

**Acceso:** `ADMIN`.

## 16.11 `PUT /admin/settings/:key`

Actualiza configuración no clínica por esquema permitido, auditando el cambio. La edición de TTL QR queda sujeta a DEC-P01; los pases emitidos mantienen su expiresAt.

**Acceso:** `ADMIN`; cambios clínicos requieren `CLINICAL_REVIEWER` y flujo específico.

---

# 17. Matriz de permisos por endpoint

| Área | Estudiante | Psicólogo | Revisor clínico | Admin |
|---|:---:|:---:|:---:|:---:|
| `/auth/*`, `/auth/me` | ✅ propio | ✅ propio | ✅ propio | ✅ propio |
| `/consents/*` | ✅ propio | Según uso | Según uso | Según uso |
| `/instruments/active` | ✅ | ❌ | ✅ si permiso | ✅ si permiso |
| `/assessments*` | ✅ propio | ❌ | ❌ Fase 1 | ❌ individual |
| `/crisis/guidance` | ✅ | ✅ | ✅ | ✅ |
| `/resources*`, `/simulator/*` | ✅ | ✅ | ✅ | ✅ |
| `/checklists*`, `/preparation-sheets*` | ✅ propio | ❌ | ❌ | ❌ |
| `/qr-passes*` | ✅ propio | ❌ | ❌ | Estado/auditoría limitada |
| `/professional/qr-passes/*` | ❌ | ✅ | Según rol adicional | ❌ |
| `/orientation/tasks/*` | ✅, limitado | ❌ | ❌ | ❌ |
| `/content*` administrativo | ❌ | Según permiso | ✅ | Según permiso técnico |
| `/admin/*` | ❌ | ❌ | Según permiso clínico | ✅ |

---

# 18. Seguridad de API

## 18.1 Controles obligatorios

| Control | Aplicación |
|---|---|
| HTTPS | Todos los endpoints en demo/producción. |
| Cookies seguras | `HttpOnly`, `Secure`, `SameSite`; validación Origin y token CSRF obligatorios en escrituras. |
| Guards backend | Auth, rol y ownership en cada ruta protegida. |
| DTO validation | `class-validator`/Zod; rechazar campos/rangos inválidos. |
| Rate limiting | Login, recuperación, orientación, QR y consulta profesional. |
| Idempotencia | Evaluación, creación QR, consulta QR y publicación contenido. |
| Error seguro | No revelar existencia de recursos ajenos, tokens, stack traces ni secretos. |
| Auditoría | Roles, QR, publicación, configuración, bloqueos LLM y eventos críticos. |
| Logs minimizados | No registrar contraseñas, tokens, textos sensibles ni prompts completos. |

## 18.2 CORS y CSRF

En desarrollo, Next.js y NestJS pueden ejecutarse en puertos distintos. NestJS deberá permitir únicamente el origen web configurado y habilitar credenciales:

```text
origin: WEB_URL
credentials: true
methods: GET, POST, PATCH, PUT, DELETE
```

Dado el uso de cookies, se deberá implementar una estrategia CSRF apropiada antes de despliegue público, por ejemplo token anti-CSRF para operaciones de escritura, validación de origen y cookies `SameSite` adecuadas.

## 18.3 Sanitización de respuesta

Los DTOs de respuesta deberán seleccionarse explícitamente. Nunca serializar entidades Prisma completas si contienen campos internos como:

- `password_hash`
- `session_token_hash`
- `token_hash`
- instrucciones de sistema/prompt
- `ip_hash`
- metadatos sensibles
- respuestas crudas de evaluación hacia roles no propietarios

---

# 19. Estados y transiciones API

## 19.1 Evaluación

```text
DRAFT → SUBMITTED → PROCESSED
                    └→ CRISIS_ROUTED
DRAFT → DELETED
```

## 19.2 QR

```text
ACTIVE → CONSULTED (reapertura solo del profesional vinculado)
ACTIVE o CONSULTED → REVOKED (revocación)
ACTIVE o CONSULTED → EXPIRED (vencimiento)
```

## 19.3 Contenido

```text
DRAFT → IN_REVIEW → APPROVED → PUBLISHED → ARCHIVED
             └──────→ DRAFT (devolución registrada en content_reviews)
```

## 19.4 LLM

```text
REQUESTED → BLOCKED_INPUT
          → CRISIS_ROUTED
          → PROVIDER_ERROR → FALLBACK
          → SUCCESS
          → BLOCKED_OUTPUT → FALLBACK
```

---

# 20. Mapeo de endpoints a flujos verticales

| Flujo | Endpoints principales |
|---|---|
| Identidad/consentimiento | `/auth/register`, `/auth/login`, `/auth/me`, `/consents/current`, `/consents/accept` |
| Detección | `/instruments/active`, `/assessments`, `/assessments/mine` |
| Crisis | `/crisis/guidance`, respuesta `CRISIS_ROUTED` en evaluación/LLM |
| Simulador/contenido | `/resources`, `/resources/:slug`, `/simulator/stages`, `/checklists` |
| Ficha/QR | `/preparation-sheets`, `/qr-passes/preview`, `/qr-passes`, `/qr-passes/:id/revoke` |
| Panel profesional | `/professional/qr-passes/consult`, `/professional/qr-passes/:id/mark-attended` |
| LLM/RAG | `/orientation/tasks/:taskCode` |
| Contenido clínico | `/content`, `/content/:id/review`, `/content/:id/publish`, `/content/:id/archive` |
| Administración | `/admin/users`, `/admin/metrics`, `/admin/audit-events`, `/admin/incidents`, `/admin/settings` |

---

# 21. Criterios de aceptación del documento

Este contrato se considera aprobado si:

- [ ] Define endpoints suficientes para los módulos M01–M10 de Fase 1.
- [ ] Usa sesiones con cookies seguras y autorización backend.
- [ ] Establece formato consistente de éxito, error y paginación.
- [ ] Mantiene cálculo/crisis fuera de Gemini.
- [ ] Protege QR mediante tokens opacos y consulta profesional autorizada.
- [ ] Restringe endpoint LLM a tareas guiadas y datos no sensibles en Free Tier.
- [ ] Define idempotencia, rate limits, DTO validation y auditoría para operaciones críticas.
- [ ] Sirve de base para Swagger/OpenAPI, controllers NestJS y cliente Next.js.

---

# 22. Siguiente documento

El siguiente entregable será:

> **11-arquitectura-llm-rag-campusmente.md**

Definirá en profundidad el copiloto Gemini: tareas, clasificación de entrada, reglas de crisis, RAG, prompts, filtros de salida, privacidad, evaluación/red-team, fallback y métricas técnicas.


---

# Contratos complementarios obligatorios

| Endpoint | Acceso | Contrato mínimo |
|---|---|---|
| GET /auth/csrf | Sesión o contexto preautenticado limitado | Entrega token ligado a contexto, `no-store`; no habilita funciones del sistema. |
| POST /auth/password-reset/confirm | Token de recuperación válido | Token temporal de un solo uso y nueva contraseña; invalidar sesiones previas, respuestas sin enumeración. |
| POST /assessment-drafts | STUDENT + consentimiento | Crear borrador con versiones fijadas; registrar inicio. |
| GET /assessment-drafts/:id | STUDENT propietario | Leer borrador privado. |
| PATCH /assessment-drafts/:id | STUDENT propietario | Guardar respuestas parciales válidas y control de revisión. |
| DELETE /assessment-drafts/:id | STUDENT propietario | Eliminar borrador, no una evaluación procesada. |
| GET /checklists | STUDENT | Listar únicamente checklists propias. |
| GET /checklists/:id | STUDENT propietario | Leer detalle privado. |
| GET /qr-passes/:qrPassId/image | STUDENT propietario | Imagen PNG; `no-store`, sin URL pública permanente; ACTIVE o CONSULTED y consentimiento vigente. Denegar vencidos/revocados. |
| PATCH /content/:resourceId/versions/:versionId | Editor autorizado | Editar solo borrador; actualizar revisión. |
| POST /content/:resourceId/versions | Editor autorizado | Nueva versión, sin mutar una publicada. |
| POST /content/:resourceId/versions/:versionId/submit-review | Editor autorizado | DRAFT → IN_REVIEW. |
| POST /rule-configurations | CLINICAL_REVIEWER | Proponer nueva versión de configuración por instrumento. |
| POST /rule-configurations/:id/approve | CLINICAL_REVIEWER autorizado | Aprobar versión con evidencia de revisión; demo no equivale a aprobación real. |
| POST /rule-configurations/:id/publish | CLINICAL_REVIEWER | Activar solo versión aprobada; no modificar resultados pasados. |
| POST /crisis-protocols | CLINICAL_REVIEWER | Crear versión de mensajes y contactos. |
| POST /crisis-protocols/:id/approve | CLINICAL_REVIEWER | Registrar revisión de versión y vigencia. |
| POST /crisis-protocols/:id/publish | CLINICAL_REVIEWER | Publicar solo protocolo aprobado; distinguir demo sintética. |

El agente debe completar DTO/OpenAPI, ownership, permisos y errores de estos contratos antes de implementar cada flujo. Las rutas ya descritas para revisión/publicación conservan sus contratos; estas rutas cierran huecos, no crean un segundo workflow.

POST /assessments acepta `draftId` opcional y referencia las versiones fijadas; el envío completo directo fija versiones publicadas al inicio de esa transacción. Ficha y assessmentId son opcionales en preview; exigir al menos un campo disponible propio. Sin assessmentId se rechaza ORIENTATION_LEVEL. POST /qr-passes usa únicamente previewId y confirmed como autoridad; campos redundantes enviados por el cliente no cambian la proyección. Cambios de origen/consentimiento o preview vencida producen 409 PREVIEW_STALE.

La consulta profesional verifica siempre rol, consentimiento, expiración y estado antes de devolver datos. Un psicólogo distinto al vinculado recibe 403 QR_BOUND_TO_OTHER_PROFESSIONAL; un revocado/vencido recibe 410. Marcar atención requiere el profesional vinculado y no finaliza el pase. El propietario puede revocar ACTIVE o CONSULTED; repetir revocación es idempotente.

Las claves idempotentes se delimitan por usuario, ruta y hash de payload y se conservan 24 horas en demo. Un payload distinto con la misma clave produce 409. Reintentar no crea un segundo pase, no reinicia TTL ni restaura acceso. Antes de repetir una respuesta sensible se verifica la autorización vigente y el estado actual, incluido QR ya revocado o rol retirado. GET /qr-passes/mine y los detalles omiten token, ciphertext, nonce/tag y hash.

CSRF: lista exacta de orígenes permitidos, sin wildcard con credenciales; validar Origin y token en POST/PUT/PATCH/DELETE con cookie. Auth, reset y bootstrap CSRF tienen controles específicos y rate limit. Health checks mínimos son excepciones de infraestructura, no una puerta a funciones del sistema.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-02 | CORREGIDO_DOCUMENTALMENTE | Edición 1.2 con correcciones puntuales, precedencia y original separado; mapa de cambios. |
| AUD-10 | POR_IMPLEMENTAR | Agregar create/read/patch/delete, CAS, versiones fijadas, retiro, reanudación y verificación. |
| AUD-11 | POR_IMPLEMENTAR | Contratos explícitos, estados de solicitud, cascade acceso y purga con evidencia. |
| AUD-12 | POR_IMPLEMENTAR | Ruta CSV con filtros/supresión idénticos al panel, neutralización de fórmulas y auditoría. |
| AUD-13 | POR_IMPLEMENTAR | Base técnica de 22 y tarea OpenAPI previa a código por flujo; comparación final de contratos. |
| AUD-14 | POR_IMPLEMENTAR | GET/detail/PATCH draft/submit-review/approve/publish/archive con revisión CAS y autorización. |
| AUD-15 | POR_IMPLEMENTAR | IDs inmutables en draft/assessment/result y snapshots de referencia; retiro no recalifica historia. |
| AUD-16 | POR_IMPLEMENTAR | Record transaccional actor/ruta/keyhash/payloadhash/resultado/expiry; revisar autorización vigente antes de replay. |
| AUD-17 | POR_IMPLEMENTAR | Hash/expiry/consumedAt e invalidación de sesiones; correo capturado de demo primero. |
| AUD-18 | POR_IMPLEMENTAR | Catálogo, deduplicación y eventos mínimos; envío directo también cuenta inicio sin crear borrador ficticio. |
| AUD-19 | CORREGIDO_DOCUMENTALMENTE | Fuente catalogada topics en ficha, IDs permitidos y label aprobado; no inferir de respuestas sensibles. |
| AUD-21 | CORREGIDO_DOCUMENTALMENTE | Estados canónicos; OBSERVADO/RECHAZADO son decisiones registradas y retornan DRAFT, sin aprobación vigente. |
| AUD-22 | CORREGIDO_DOCUMENTALMENTE | Preview independiente10 min; pase ACTIVE/CONSULTED→REVOKED o EXPIRED; atención no terminal. |
| AUD-23 | PENDIENTE_DECISION | DEC-P01: no decidir alcance unilateral; demo provisional7 d; cambio política para nuevos pases no muta existentes. |
| AUD-25 | CORREGIDO_DOCUMENTALMENTE | Toda escritura cookie POST/PUT/PATCH/DELETE con controles auth/bootstrap específicos. |
| AUD-27 | PENDIENTE_DECISION | DEC-P03 explicita tratamientos bloqueados y lectura propia; no prometer borrado por revocar; probar cascadas. |
| AUD-28 | POR_IMPLEMENTAR | Discriminated union con guidance y persistencia definida; UI prioriza crisis antes de tratamiento normal. |
| AUD-37 | PENDIENTE_DECISION | DEC-P02 propone actuar sobre dato crítico validado al guardar y al enviar; política determinista revisable; bloquear cierre hasta decisión. |
| AUD-38 | POR_IMPLEMENTAR | Separar10 min preview/24 hidempotencia/30 dlogs/7 dbackup demo; borrado y restauración impiden reaparición sin política aprobada. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
