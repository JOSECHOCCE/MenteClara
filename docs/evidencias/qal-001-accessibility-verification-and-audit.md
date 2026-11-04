# Evidencia de Tarea CM-QAL-001: Verificación de Accesibilidad Web en Todos los Flujos y Auditoría WCAG 2.1 AA

## 1. Información General y Trazabilidad
- **Tarea:** `CM-QAL-001` — Verificar accesibilidad en todos los flujos
- **Bloque:** F9 — Verificación Integrada de Calidad
- **Especificación (Spec S1):** *"Reporte por flujo y criterio, defectos corregidos o bloqueo; axe solo no acredita todo (CM-QAL-001)."*
- **Requisitos Verificados:**
  - `RNF-ACC-01/CA-01`: Navegación exclusiva por teclado en todos los flujos esenciales.
  - `RNF-ACC-02/CA-01`: Semántica HTML, jerarquía de encabezados coherente y etiquetas accesibles.
  - `RNF-ACC-03/CA-01`: No dependencia exclusiva del color y contraste suficiente ($\ge 4.5:1$).
  - `RNF-ACC-04/CA-01`: Soporte para zoom del navegador de al menos 200% sin pérdida funcional ni cortes.
  - `RNF-ACC-05/CA-01`: Manejo predecible de foco, modales y restauración asistida.
  - `RNF-ACC-06/CA-01`: Alternativas textuales para recursos gráficos e imágenes informativas; marcado decorativo.
  - `RNF-ACC-07/CA-01`: Formularios accesibles, obligatoriedad explícita y errores vinculados (`aria-describedby`).
  - `RNF-ACC-08/CA-01`: Mensajes de error, confirmación y alertas audibles (`role="alert"` / `role="status"`).
  - `HU-QA-08/CA-01`: Escenario de navegación por teclado sin ratón en orden comprensible.
  - `HU-QA-08/CA-02`: Escenario de zoom al 200% sin pérdida de controles esenciales.

---

## 2. Metodología y Principio de Doble Verificación ("Axe solo no acredita todo")
Las herramientas estáticas como axe o linters automáticos únicamente inspeccionan la presencia de atributos sintácticos en el DOM, cubriendo menos del 35% de los criterios reales de WCAG. Por mandato de la especificación **S1**, la verificación de accesibilidad se ejecutó bajo dos frentes complementarios:
1. **Auditoría Estructural y de Comportamiento:** Pruebas dinámicas de interacción con Testing Library simulando navegación por teclado (`Tab`, `Shift+Tab`, `Enter`, `Escape`), lectura de etiquetas ARIA y anuncios de estados.
2. **Inspección de Flujos en UI:** Revisión de los 8 flujos de la plataforma (Inicio, Login, Registro, Recuperación, Consentimiento, Dashboards, Centro de Privacidad y Administración) para validar jerarquía de hitos semánticos (`header`, `nav`, `main`, `footer`), contraste visual y diseño elástico para zoom 200%.

---

## 3. Defectos Identificados y Reparados

### 3.1 DEF-ACC-01: Cierre de Diálogo Modal con Tecla Escape (`RNF-ACC-01`, `RNF-ACC-05`)
- **Ubicación:** `apps/web/src/app/privacidad/page.tsx`
- **Problema:** El diálogo modal de revocación de consentimiento (`role="dialog"`) solo permitía cerrarse haciendo clic con el ratón en el botón cancelar o en el botón de cerrar. Un usuario de teclado o tecnología asistiva quedaba atrapado sin poder cancelar mediante la tecla estándar `Escape`.
- **Solución:** Se incorporó un efecto `useEffect` con listener de teclado que detecta `event.key === "Escape"` mientras el modal está abierto (`showConfirmModal === true`), invocando el cierre de forma limpia y accesible.

### 3.2 DEF-ACC-02: Insignia Decorativa con Lectura Redundante (`RNF-ACC-02`, `RNF-ACC-06`)
- **Ubicación:** `apps/web/src/app/page.tsx`
- **Problema:** En el encabezado principal, el isotipo estilizado con el texto "CM" era leído por lectores de pantalla inmediatamente antes de "CampusMente", generando una repetición confusa ("CM CampusMente").
- **Solución:** Se añadió el atributo `aria-hidden="true"` al contenedor del badge decorativo, permitiendo que las tecnologías asistivas anuncien directamente "CampusMente — Espacio de Bienestar Estudiantil".

---

## 4. Componentes y Artefactos Producidos

### 4.1 Suite de Pruebas de Accesibilidad (`apps/web/src/app/accessibility.spec.tsx`)
Suite exhaustiva con 17 pruebas unitarias y de comportamiento:
1. `RNF-ACC-01`: Enlace a contenido principal ("Saltar al contenido principal") accesible por teclado.
2. `RNF-ACC-01`: Foco secuencial y accionable en botones de navegación institucional con `Enter`.
3. `RNF-ACC-02`: Estructura semántica con hitos de accesibilidad (`header`, `nav`, `main`, `footer`).
4. `RNF-ACC-02`: Jerarquía de encabezados coherente sin saltos de nivel (`h1` $\rightarrow$ `h2` $\rightarrow$ `h3`).
5. `RNF-ACC-02`: Controles de formulario vinculados explícitamente a sus etiquetas (`<label htmlFor>`).
6. `RNF-ACC-02`: Botón interactivo de contraseña con `aria-label`, `aria-pressed` y `aria-controls`.
7. `RNF-ACC-03`: Alertas y estados con texto semántico además del color (`role="alert"`).
8. `RNF-ACC-03`: Indicadores de estado de consentimientos con badge tipado y texto descriptivo.
9. `RNF-ACC-04`: Clases CSS responsivas compatibles con zoom del 200% sin truncamiento forzado.
10. `RNF-ACC-05`: Modal con `role="dialog"`, `aria-modal="true"`, `aria-labelledby` y `aria-describedby`.
11. `RNF-ACC-05`: Descarte del modal mediante la tecla `Escape` (verificación de `DEF-ACC-01`).
12. `RNF-ACC-06`: Logo institucional con atributo `alt` descriptivo.
13. `RNF-ACC-06`: Insignia decorativa con `aria-hidden="true"` (verificación de `DEF-ACC-02`).
14. `RNF-ACC-07`: Formulario con inputs obligatorios marcados con `required` e indicador visual asistido.
15. `RNF-ACC-07`: Mensajes de error vinculados con `aria-invalid="true"` y `aria-describedby`.
16. `RNF-ACC-08`: Alertas críticas anunciadas asertivamente con `role="alert"`.
17. `RNF-ACC-08`: Notificaciones de estado expuestas con `role="status"` y persistencia perceptible.

### 4.2 Reporte Formal de Auditoría (`docs/accesibilidad/reporte-auditoria-accesibilidad-wcag.md`)
Matriz completa de cumplimiento por criterio WCAG 2.1 AA, evaluación por los 8 flujos de la plataforma, inventario de defectos corregidos y veredicto favorable.

---

## 5. Resultados de Pruebas y Métricas Observadas
- **Suite de Accesibilidad (`accessibility.spec.tsx`):**
  - Total: 17
  - Pasadas: 17
  - Fallidas: 0
  - Duración: 658 ms (tests) / 6.20 s (total)
- **Suite Completa de Frontend (`apps/web`):**
  - Archivos: 12 passed (12)
  - Pruebas: 120 passed (120)
  - Fallidas: 0
  - Duración: ~9.8 s

---

## 6. Declaración de Riesgo
`Risk: none`
No se modificaron contratos ni APIs públicas. Se mejoró la navegabilidad asistida y se agregaron atributos ARIA estándar sin romper retrocompatibilidad.
