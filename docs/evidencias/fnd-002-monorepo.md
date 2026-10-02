# Evidencia de Monorepo y Dependencias Compatibles — CM-FND-002

Fecha y hora: 2026-10-02T12:33:00-05:00
Tarea: `CM-FND-002` — Crear monorepo y fijar dependencias compatibles
Estado: **VERIFICADO**

---

## 1. Estructura de Workspaces Creada

Se estableció la arquitectura monorepo basada en `pnpm` workspaces (`pnpm-workspace.yaml`):

```
CampusMentev2/
├── package.json              # Configuración raíz con scripts recursivos y engines
├── pnpm-workspace.yaml       # Declaración de apps/* y packages/* + onlyBuiltDependencies
├── pnpm-lock.yaml            # Lockfile congelado y reproducible
├── tsconfig.base.json        # Base TypeScript estricta para todos los proyectos
├── apps/
│   ├── api/                  # Backend NestJS 11 + Express + Prisma 6 + TypeScript
│   └── web/                  # Frontend Next.js 15 + React 19 + Tailwind CSS + TypeScript
└── packages/
    ├── config/               # Validación de entorno Zod y aislamiento de secretos
    ├── contracts/            # Contratos de dominio puros (sin dependencias a Nest/Prisma)
    └── ui/                   # Biblioteca de componentes accesibles (WCAG AA) y tokens
```

---

## 2. Dependencias y Versiones Compatibles Fijadas

- **Node.js:** `>=22.19.0` (ejecutado con v24.13.0)
- **pnpm:** `12.8.1`
- **TypeScript:** `5.7.3` / `5.9.3`
- **React / React-DOM:** `19.0.0`
- **Next.js:** `15.1.6` / `15.5.27`
- **NestJS:** `11.0.9` (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`)
- **Prisma:** `6.3.1` / `6.19.3` (`prisma`, `@prisma/client`)
- **Zod:** `3.24.1`
- **Vitest:** `3.0.5`
- **Tailwind CSS:** `3.4.17`

---

## 3. Pruebas de Verificación Ejecutadas

### 3.1 Comportamiento negativo: Script inexistente falla claramente
Comando:
```powershell
pnpm run script-inexistente
```
Resultado:
- Código de salida: `1`
- Mensaje:
  `Error: ERR_PNPM_NO_SCRIPT`
  `Missing script: script-inexistente`

### 3.2 Compilación y Typecheck de todos los workspaces
Comando:
```powershell
pnpm run typecheck
```
Resultado:
- Código de salida: `0`
- Todos los paquetes (`@campusmente/contracts`, `@campusmente/config`, `@campusmente/ui`, `@campusmente/api`, `@campusmente/web`) compilaron con cero errores.

### 3.3 Build de los paquetes compartidos
Comando:
```powershell
pnpm --filter @campusmente/contracts run build; pnpm --filter @campusmente/config run build; pnpm --filter @campusmente/ui run build; pnpm --filter @campusmente/api run build
```
Resultado:
- Código de salida: `0`
- Artefactos compilados exitosamente en `dist/`.
