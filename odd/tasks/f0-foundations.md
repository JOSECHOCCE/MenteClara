# Feature: F0 — Fundaciones y Entorno de CampusMente

- **Documento:** `odd/tasks/f0-foundations.md`
- **Topic Engram:** `odd/f0-foundations/tasks`
- **Bloque:** F0 (CM-FND-001 a CM-FND-012)
- **Modo TDD:** OFF para configuración de infraestructura; verificaciones funcionales automáticas por tarea
- **Estado global:** EN_CURSO

---

## 1. Contexto y Objetivo

CampusMente es una plataforma web para detección temprana y orientación psicológica universitaria (UNSCH), orientada a complementar y preparar la atención presencial sin diagnosticar, sin agendar citas y sin sustituir la evaluación clínica.

El objetivo del bloque F0 es establecer las fundaciones del sistema de forma reproducible y verificable:
- Repositorio Git limpio e inicializado en la raíz del proyecto.
- Arquitectura monorepo con `pnpm` workspaces (`apps/web`, `apps/api`, `packages/contracts`, `packages/ui`, `packages/config`).
- TypeScript estricto, ESLint, Prettier y aislamiento de capas arquitectónicas (dominio aislado de infraestructura/Nest/Prisma).
- Configuración de base de datos PostgreSQL con soporte pgvector en Docker Compose.
- Esquema de base de datos inicial y migraciones con Prisma, siguiendo convenciones de UUID, timestamps UTC e integridad referencial.
- Separación de configuración pública vs secreta con validación estricta al inicio y exclusión de secretos.
- Infraestructura de pruebas unitarias, de integración con base de datos de prueba y tests de salud/readiness.
- Configuración de pruebas E2E con Playwright.
- Endpoints de salud (`/health/live`, `/health/ready`) separando liveness de disponibilidad de base de datos.
- Pipeline de CI en GitHub Actions que ejecute lint, build, tests y análisis de secretos.
- Base de diseño visual accesible (`DESIGN.md`, tokens, componentes base accesibles con roles y etiquetas semánticas).
- Infraestructura de seeds sintéticos protegida contra ejecuciones accidentales fuera del entorno demo.

---

## 2. Restricciones y Contratos

1. **Sin datos clínicos reales ni credenciales en código:** Todo dato es estrictamente sintético (ficticio) y adecuadamente rotulado.
2. **Respeto a las instrucciones y entorno nativo:** No sobrescribir `AGENTS.md` ni modificar configuraciones nativas del harness Gentle.
3. **Validación real por evidencia:** Ninguna tarea se marca VERIFICADO sin ejecución real de comandos y registro de salida.
4. **Respeto al alcance F0:** No adelantar tablas o seeds de módulos posteriores (como usuarios, instrumentos, fichas) sin sus correspondientes contratos y migraciones.

---

## 3. Plan de Tareas y Estado

- [x] **CM-FND-001**: Reconocer repositorio y registrar entorno Gentle Shell
  - *Dependencias*: Ninguna
  - *Evidencia*: `docs/evidencias/entorno-inicial.md`
  - *Resultado*: Git root local diagnosticado, Node v24.13.0, pnpm 12.8.1, gentle-ai 3.7.0, engram 2.2.1 comprobados. Integridad documental validada.

- [x] **CM-FND-002**: Crear monorepo y fijar dependencias compatibles
  - *Dependencias*: CM-FND-001
  - *Superficies*: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/`, `packages/`
  - *Evidencia*: `docs/evidencias/fnd-002-monorepo.md`
  - *Resultado*: Monorepo pnpm funcional con apps/api, apps/web, packages/config, packages/contracts, packages/ui. Typecheck 0 errores, script inexistente falla con error claro.

- [ ] **CM-FND-003**: Configurar compilación estricta y análisis estático
  - *Dependencias*: CM-FND-002
  - *Superficies*: `tsconfig.base.json`, `packages/config/`, `.eslintrc.js` / `eslint.config.mjs`, scripts en paquetes
  - *Criterios*: TypeScript en modo estricto en todos los workspaces; reglas de límites arquitectónicos verificables (import de infraestructura en dominio falla).

- [ ] **CM-FND-004**: Levantar PostgreSQL y pgvector en Docker
  - *Dependencias*: CM-FND-002
  - *Superficies*: `docker-compose.yml`, `docker/`
  - *Criterios*: Definición de servicio PostgreSQL con pgvector, healthcheck y documentación de puertos y volúmenes de demo.

- [ ] **CM-FND-005**: Preparar Prisma y migraciones reproducibles
  - *Dependencias*: CM-FND-004
  - *Superficies*: `prisma/schema.prisma`, `packages/contracts/`, migraciones iniciales
  - *Criterios*: Modelado de tabla de infraestructura / auditoría inicial, generación de cliente Prisma tipado, migración reproducible.

- [ ] **CM-FND-006**: Separar configuración pública y secreta
  - *Dependencias*: CM-FND-002
  - *Superficies*: `.gitignore`, `.env.example`, `packages/config/src/env.ts`
  - *Criterios*: Validación tipada con Zod; omisión de variable requerida genera fallo redactado sin filtrar secretos; `.env` excluido en `.gitignore`.

- [ ] **CM-FND-007**: Configurar pruebas unitarias y API con DB temporal
  - *Dependencias*: CM-FND-003, CM-FND-005
  - *Superficies*: `vitest.config.ts` o `jest.config.ts`, `tests/`
  - *Criterios*: Pruebas unitarias ejecutables en memoria y prueba de API/persistencia con guard de DATABASE_URL para evitar sobreescritura accidental.

- [ ] **CM-FND-008**: Configurar Playwright y pruebas de navegador
  - *Dependencias*: CM-FND-002, CM-FND-007
  - *Superficies*: `playwright.config.ts`, `tests/e2e/`
  - *Criterios*: Configuración de servidor local, captura de evidencias sin PII, smoke test inicial.

- [ ] **CM-FND-009**: Exponer salud y disponibilidad del backend
  - *Dependencias*: CM-FND-004, CM-FND-006
  - *Superficies*: `apps/api/src/health/`
  - *Criterios*: `/health/live` responde OK sin depender de DB; `/health/ready` comprueba conexión a DB sin revelar secretos; códigos 200 y 503 probados.

- [ ] **CM-FND-010**: Crear pipeline CI completo
  - *Dependencias*: CM-FND-007, CM-FND-008, CM-FND-009
  - *Superficies*: `.github/workflows/ci.yml`
  - *Criterios*: Workflow estructurado con lint, typecheck, test:unit, test:api, build y secret scan explícito.

- [ ] **CM-FND-011**: Implementar base visual y prototipos Stitch
  - *Dependencias*: CM-FND-002
  - *Superficies*: `DESIGN.md`, `packages/ui/`, `apps/web/`
  - *Criterios*: Sistema de diseño documentado con tokens accesibles (WCAG AA), componentes con etiquetas y foco visibles, diseño responsive móvil y desktop.

- [ ] **CM-FND-012**: Crear infraestructura de seeds sintéticos y reset acotado
  - *Dependencias*: CM-FND-005, CM-FND-006
  - *Superficies*: `scripts/seed.ts`, `packages/contracts/`
  - *Criterios*: Script idempotente que rechaza ejecución en bases que no sean de demo/test; seeds estructurados para soportar expansión por bloques.

---

## 4. Registro de Evidencias

- `docs/evidencias/entorno-inicial.md` (CM-FND-001: VERIFICADO)
