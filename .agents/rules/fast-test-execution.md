# Regla de Workspace: Ejecución Rápida de Pruebas Enfocadas por Tarea

Esta regla es **obligatoria** y aplica a todas las sesiones y subagentes que operen en este repositorio.

## Directiva de Pruebas por Tarea

1. **Ejecución Durante el Desarrollo y Verificación de Tarea:**
   - En cada tarea individual se ejecutan **exclusivamente las pruebas enfocadas** (los archivos `.spec.ts` nuevos o modificados para la tarea en curso, tanto en `@campusmente/contracts` como en `@campusmente/api`).
   - El tiempo de ejecución debe mantenerse en **1 a 3 segundos**.
   - Queda **prohibido correr la suite completa de 650+ pruebas en cada tarea individual**, ya que introduce demoras innecesarias de 30-35 segundos por iteración.

2. **Cómputo de Métricas Canónicas:**
   - La métrica canónica de 4 valores:
     - `(1) Previas`: Total acumulado de la tarea inmediatamente anterior.
     - `(2) Nuevas`: Cantidad de pruebas nuevas verificadas en la tarea actual.
     - `(3) Total acumulado`: Previas + Nuevas.
     - `(4) Pass / Fail`: 100% PASS de las pruebas enfocadas.
   - Se calcula matemáticamente sumando las pruebas nuevas sobre la base previa conocida.

3. **Ejecución de Suite Completa Monorepo:**
   - La suite completa de todas las pruebas del monorepo se ejecuta **únicamente**:
     - Al finalizar y cerrar el bloque completo de características (ej. al terminar todo el Bloque F2).
     - O cuando el usuario lo solicite explícitamente.
