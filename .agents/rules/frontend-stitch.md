# Regla de Workspace: Frontend con Google Stitch Obligatorio (ADR-003)

Queda **estrictamente prohibido** que el modelo o agente diseñe interfaces de usuario o componentes visuales desde cero a ciegas en `apps/web`.

## Directiva de Diseño

1. Todo diseño visual debe provenir de prototipos o exportaciones de **Google Stitch** para evitar interfaces genéricas, utilitarias o frías.
2. Ante una tarea de frontend:
   - **Paso 1:** Definir requisitos y preparar el prompt detallado para Google Stitch.
   - **Paso 2:** Esperar el prototipo/código exportado de Google Stitch suministrado o validado por el usuario.
   - **Paso 3:** Realizar la ingeniería de software: traducción a Next.js/Tailwind, accesibilidad WCAG 2.1 AA (foco visible, ARIA, contraste), conexión con contratos de `@campusmente/contracts` y pruebas automatizadas.
