# Regla de Workspace: Frontend con Figma MCP y 21st (ADR-024)

Queda **estrictamente prohibido** que el modelo o agente diseñe interfaces de usuario o componentes visuales desde cero a ciegas en `apps/web` o utilice Google Stitch (reemplazado por ADR-024).

## Directiva de Diseño

1. Todo diseño visual del frontend (`apps/web`) se trabaja en **Figma** mediante el servidor MCP (`figma_figma`), apoyado en componentes e inspiración de **21st** (`21st` MCP) y referencias externas (por ejemplo, **Mobbin** `mobbin_mobbin` MCP) para lograr una interfaz moderna, cálida, accesible y no genérica.
2. Ante una tarea de frontend:
   - **Paso 1:** Definir requisitos de pantalla/flujo y diseñar o inspeccionar el diseño aprobado en **Figma** vía MCP (apoyándose en 21st / Mobbin cuando corresponda).
   - **Paso 2:** Validar con el usuario el diseño visual antes de implementarlo en código.
   - **Paso 3:** Implementar en Next.js + Tailwind CSS con accesibilidad WCAG 2.1 AA (foco visible, ARIA, contraste), conexión con contratos reales de `@campusmente/contracts`, verificación en vivo contra la API y pruebas automatizadas.
