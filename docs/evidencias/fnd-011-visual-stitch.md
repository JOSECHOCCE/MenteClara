# Evidencia CM-FND-011: Implementar base visual y prototipos Stitch

| Campo                | Valor                                       |
| -------------------- | ------------------------------------------- |
| **Tarea**            | CM-FND-011                                  |
| **Fecha**            | 2026-10-05                                  |
| **Estado**           | VERIFICADO                                  |
| **Alcance Desktop**  | Exclusivamente escritorio (≥ 1024px)        |

---

## 1. Cambios Realizados

### 1.1 DESIGN.md — Principio Desktop-Only
- Principio #4 actualizado de "Mobile-First" a **"Desktop accesible"**
- Resolución mínima: ≥ 1024px
- Foco visible y navegación por teclado obligatorios

### 1.2 Tokens de Diseño (Tailwind + packages/ui)
- **tailwind.config.js**: Paleta completa con `campus-slate-200`, `campus-slate-500`, `campus-crisis-100`, `campus-crisis-900`, `campus-amber-{50,500,700}`
- **packages/ui/src/index.tsx**: Tokens JS exportados con todas las escalas documentadas en DESIGN.md
- **Font family** configurada como extensión de Tailwind
- **Desktop utilities**: `min-w-desktop` (1024px), `rounded-campus` (0.75rem)

### 1.3 Componentes Base Accesibles (WCAG AA)
| Componente | Rol/Elemento    | Accesibilidad                                    |
|------------|-----------------|--------------------------------------------------|
| **Button** | `<button>`      | `focus-visible:ring-2`, `aria-busy`, disabled     |
| **Input**  | `<input>`       | `<label htmlFor>`, `aria-invalid`, `aria-describedby` |
| **Alert**  | `role="alert"` / `role="status"` | Crisis → `role="alert"` (asertivo); info → `role="status"` |
| **Card**   | `<article>`     | Borde contraste ≥ 3:1, slots title/footer         |

### 1.4 Estilos Globales Desktop (globals.css)
- `min-width: 1024px` en body
- **Skip-link** accesible para navegación por teclado (`Saltar al contenido principal`)
- `:focus-visible` global con anillo teal
- `:focus:not(:focus-visible)` elimina outline en clics de ratón
- Utilidades `campus-container` y `campus-section` como @layer components
- Animaciones: `animate-fade-in`, `animate-slide-up`

### 1.5 Layout con Skip-link
- `apps/web/src/app/layout.tsx` incluye `<a href="#main-content" class="skip-link">`

---

## 2. Pruebas Ejecutadas

### 2.1 Pruebas de Componentes (vitest + jsdom + @testing-library/react)

```
packages/ui test:unit:  ✓ src/index.spec.tsx (37 tests) 332ms
packages/ui test:unit:  Test Files  1 passed (1)
packages/ui test:unit:       Tests  37 passed (37)
```

**Detalle por componente:**
- **Tokens** (5 tests): paleta primaria, crisis, neutral completa, warning, radios
- **Button** (10 tests): variantes (primary, crisis, secondary, outline), loading+aria-busy, disabled, focus-visible, onClick, no-click disabled
- **Input** (8 tests): label/htmlFor, id automático, requerido, error+aria-invalid+aria-describedby, helper text, prioridad error>helper, clases de error/normales
- **Alert** (6 tests): role="status" info, role="alert" crisis, warning, success, título h3, sin título
- **Card** (8 tests): article semántico, título h3, sin título, footer slot, sin footer, clases custom, borde accesible

### 2.2 Typecheck Completo

```
packages/contracts typecheck: Done
packages/config typecheck: Done
packages/ui typecheck: Done
apps/api typecheck: Done
apps/web typecheck: Done
```

### 2.3 Suite Completa de Pruebas Unitarias

```
packages/config   → 12 passed
packages/contracts → 6 passed
packages/ui       → 37 passed
apps/api          → 10 passed
apps/web          → 0 (passWithNoTests)
---
TOTAL:             65 passed
```

---

## 3. Resumen de Pruebas

| Momento          | Pruebas unitarias |
|------------------|:-----------------:|
| Antes de FND-011 | 31                |
| Nuevas en FND-011| 34                |
| Total después    | 65                |

> **Nota:** Se reemplazaron las 3 pruebas originales de tokens (index.spec.ts) por 37 pruebas comprehensivas (index.spec.tsx) que cubren tokens + componentes con renderizado real via jsdom.

---

## 4. Archivos Modificados

| Archivo | Cambio |
|---------|--------|
| `DESIGN.md` | Principio #4 actualizado a desktop |
| `packages/ui/src/index.tsx` | Componente Card añadido |
| `packages/ui/src/index.spec.tsx` | Suite completa de 37 tests (nueva) |
| `packages/ui/src/index.spec.ts` | Eliminado (migrado a .tsx) |
| `packages/ui/src/test-setup.ts` | Setup jest-dom matchers (nuevo) |
| `packages/ui/vitest.config.ts` | Config vitest+jsdom (nuevo) |
| `packages/ui/package.json` | +@testing-library/react, jest-dom, jsdom |
| `apps/web/tailwind.config.js` | Tokens completos DESIGN.md |
| `apps/web/src/app/globals.css` | Desktop styles, skip-link, focus, animations |
| `apps/web/src/app/layout.tsx` | Skip-link accesible |
