# Evidencia de Separación de Configuración Pública y Secreta — CM-FND-006

Fecha y hora: 2026-10-05T16:55:00-05:00
Tarea: `CM-FND-006` — Separar configuración pública y secreta
Estado: **VERIFICADO**

---

## 1. Diseño y Aislamiento de Configuración

En concordancia con los lineamientos de arquitectura y seguridad (RNF-PRI-01, RNF-PRI-02, RNF-PRI-03):
- **Cero secretos en el cliente:** Las aplicaciones frontend (`apps/web`) únicamente consumen variables con prefijo `NEXT_PUBLIC_*`.
- **Plantillas `.env.example` versionadas:**
  - `apps/web/.env.example`: Expone exclusivamente variables públicas de Next.js (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_ENV`).
  - `apps/api/.env.example`: Expone variables operativas del backend (`PORT`, `DATABASE_URL`, `SESSION_SECRET`, `NODE_ENV`, `CORS_ORIGIN`).
  - `.env.example` (raíz): Plantilla orquestadora del monorepo y configuración de Docker Compose.
- **Protección Git y exclusión estricta:**
  - `.gitignore` raíz y por paquete excluyen `.env`, `.env.local`, `.env.*.local`, impidiendo que credenciales reales ingresen al repositorio.
- **Validación Tipada y Redacción de Errores con Zod:**
  - En `@campusmente/config` (`packages/config/src/env.ts`):
    - `apiEnvSchema`: Valida puertos, URLs de Postgres, secretos mínimos de 32 caracteres. En caso de falla, formatea los errores omitiendo `err.input` para evitar que secretos ingresados erróneamente se impriman en logs o consolas.
    - `webEnvSchema`: Valida URLs públicas y entornos (`development`, `staging`, `production`). El parser garantiza que variables privadas de backend presentes en el entorno sean descartadas y no formen parte del objeto retornado al frontend.
- **Herramienta Automatizada de Escaneo de Secretos:**
  - `scripts/scan-secrets.mjs` (ejecutable vía `pnpm run scan:secrets`):
    - Inspecciona el árbol Git buscando cualquier archivo `.env` rastreado que no sea explícitamente `.env.example`.
    - Examina los bundles estáticos generados por Next.js (`apps/web/.next/static`) en busca de patrones sensibles (cadenas de conexión PostgreSQL, credenciales o secretos privados).

---

## 2. Pruebas y Comprobaciones Ejecutadas

### 2.1 Escáner de Secretos en Repositorio y Bundles
Comando:
```powershell
pnpm run scan:secrets
```
Salida observada:
```
[Secret Scanner] Iniciando escaneo de seguridad de secretos...
  [OK] Ningún archivo .env real rastreado en Git (solo .env.example autorizados).
  [OK] Los bundles estáticos del frontend (.next/static) no contienen secretos.
[Secret Scanner] Escaneo finalizado: Cero fugas de secretos detectadas.
```
- Resultado: **PASS** (Código de salida: 0).

### 2.2 Pruebas Unitarias de Validación y Aislamiento (`packages/config/src/env.spec.ts`)
Comando:
```powershell
pnpm --filter @campusmente/config run test:unit
```
Salida observada:
```
 ✓ src/env.spec.ts (5 tests) 8ms
   ✓ validateApiEnv > parsea correctamente variables de entorno válidas para la API
   ✓ validateApiEnv > rechaza configuración inválida cuando falta DATABASE_URL
   ✓ validateApiEnv > redacta y oculta valores sensibles en los mensajes de error sin filtrar secretos
   ✓ validateWebEnv > parsea correctamente variables de entorno públicas para la Web
   ✓ validateWebEnv > aísla estrictamente el frontend descartando propiedades privadas o de servidor

 Test Files  1 passed (1)
      Tests  5 passed (5)
```
- Resultado: **PASS** (5 pruebas unitarias exitosas).

### 2.3 Verificación de Reglas de Formato y Linter
Comandos:
```powershell
pnpm run format:check
pnpm run lint
pnpm run typecheck
```
Salidas observadas:
- `format:check`: `All matched files use Prettier code style!` (**PASS**)
- `lint`: `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.` (**PASS**)
- `typecheck`: 5 de 5 proyectos compilados sin errores de tipos (**PASS**)

---

## 3. Conclusión
La tarea `CM-FND-006` queda completamente verificada. Se garantiza la total separación de secretos, el tipado estricto de configuraciones y la protección contra fugas accidentales hacia el frontend o repositorios de código.
