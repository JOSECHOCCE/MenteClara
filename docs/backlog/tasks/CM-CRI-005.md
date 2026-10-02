# CM-CRI-005 — Construir pantalla prioritaria y ayuda manual

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CRI-003](CM-CRI-003.md), [CM-CRI-004](CM-CRI-004.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CRISIS-03](../../02-requisitos-funcionales-campusmente.md), [RNF-USE-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-08](../../03-requisitos-no-funcionales-campusmente.md), [HU-CRISIS-02](../../05-historias-de-usuario-campusmente.md), [HU-CRISIS-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Pantalla de crisis foco anunciado, mensajes fijos, contactos demo y acceso manual desde navegación autenticada; retorno a recursos seguros.

## Verificación de aceptación

Teclado/lector de pantalla funcionan; pantalla no espera proveedor; banner demo visible y no diagnóstico.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CRISIS-03/CA-01 | La pantalla no afirma un diagnóstico. |
| RF-CRISIS-03/CA-02 | La pantalla evita consejos clínicos improvisados. |
| RF-CRISIS-03/CA-03 | La pantalla permite acceder a contactos y volver a recursos seguros, sin ocultar la orientación de urgencia. |
| RNF-USE-06/CA-01 | El sistema deberá comunicar cargas, éxito, errores, guardado, expiración QR, bloqueo LLM y estado de crisis con mensajes visibles y comprensibles. |
| RNF-ACC-05/CA-01 | Los modales, pantallas de crisis y validaciones deberán mover y restaurar el foco de forma predecible para navegación asistida. |
| RNF-ACC-08/CA-01 | Los mensajes de error, confirmación y crisis deberán ser perceptibles para tecnologías asistivas y no desaparecer antes de que el usuario pueda revisarlos. |
| HU-CRISIS-02/CA-01 | Escenario: Pantalla de crisis Dado que se activa una señal crítica Cuando el estudiante llega a la vista de crisis Entonces ve un mensaje claro que indica que CampusMente no reemplaza ayuda humana inmediata Y ve contactos/rutas con fuente y fecha de validación. |
| HU-CRISIS-02/CA-02 | Escenario: Contactos no configurados en demo Dado que el entorno no tiene contactos institucionales validados Cuando se activa la pantalla de crisis Entonces el sistema advierte que no está habilitado para uso real Y no inventa números ni contactos. |
| HU-CRISIS-03/CA-01 | Escenario: Acceso manual Dado que el estudiante está en una pantalla principal del sistema Cuando selecciona “Necesito ayuda urgente” Entonces el sistema abre la pantalla de crisis Sin exigir completar cuestionarios ni usar Gemini. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `packages/ui/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
