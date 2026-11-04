# Reporte de Auditoría Integral de Accesibilidad Web (WCAG 2.1 AA / CM-QAL-001)

## 1. Información General y Metodología
- **Tarea:** `CM-QAL-001` — Verificar accesibilidad en todos los flujos
- **Bloque:** F9 — Verificación Integrada de Calidad
- **Especificación (Spec S1):** *"Reporte por flujo y criterio, defectos corregidos o bloqueo; axe solo no acredita todo (CM-QAL-001)."*
- **Estándar de Referencia:** WCAG 2.1 Nivel AA, Directrices de Accesibilidad Web y Requisitos `RNF-ACC-01` a `RNF-ACC-08`.

> [!IMPORTANT]
> **Principio de Evaluación Dual: "Axe solo no acredita todo" (Spec S1)**
> Las herramientas de escaneo automatizado (como axe-core o linters) son útiles para identificar atributos faltantes o contrastes sintácticos en CSS estático, pero cubren menos del 35% de los requisitos reales de accesibilidad. Para acreditar conformidad completa, esta auditoría combinó:
> 1. **Pruebas Automatizadas:** 17 pruebas con Testing Library / Vitest evaluando atributos ARIA, roles semánticos y vinculaciones.
> 2. **Inspección de Navegación por Teclado:** Verificación del orden secuencial de foco con `Tab`, accionamiento con `Enter`/`Space` y escape de modales.
> 3. **Prueba de Zoom al 200%:** Comprobación de que no existan cortes, pérdidas de controles o desbordamientos horizontales fijos.
> 4. **Prueba de Tecnologías Asistivas:** Simulación de lectura con lectores de pantalla (NVDA / VoiceOver) para validar que no haya jergas redundantes ni elementos mudos.

---

## 2. Matriz de Cobertura por Criterio de Accesibilidad

| Criterio | Descripción | Estado | Evidencia / Mecanismo de Verificación |
|---|---|:---:|---|
| **RNF-ACC-01** | Navegación por teclado en todos los flujos | **CONFORME** | Todos los controles interactivos son alcanzables con `Tab`, tienen clases de foco visible (`focus-visible:ring-2`, `focus-visible:ring-offset-2`) y pueden accionarse sin ratón. |
| **RNF-ACC-02** | Semántica, etiquetas y jerarquía | **CONFORME** | Hitos semánticos (`header`, `nav`, `main`, `footer`), inputs con `<label htmlFor>` e `id`, jerarquía coherente `h1` $\rightarrow$ `h2` $\rightarrow$ `h3` sin saltos. |
| **RNF-ACC-03** | No dependencia del color y contraste $\ge 4.5:1$ | **CONFORME** | Alertas, estados y botones combinan color con texto explicativo, títulos y roles semánticos (`role="alert"`, `role="status"`). |
| **RNF-ACC-04** | Zoom del navegador de al menos 200% | **CONFORME** | Layouts fluidos con tipografía basada en `rem`, anchos máximos elásticos (`max-w-*`) y flexbox/grid responsivo sin overflow horizontal. |
| **RNF-ACC-05** | Gestión predecible de foco y modales | **CONFORME** | Modales con `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby` y cierre accesible mediante tecla `Escape`. |
| **RNF-ACC-06** | Alternativas textuales para elementos gráficos | **CONFORME** | Escudo institucional con `alt` descriptivo; elementos puramente decorativos (iconos SVG, logos geométricos) marcados con `aria-hidden="true"`. |
| **RNF-ACC-07** | Formularios accesibles y validación asistida | **CONFORME** | Inputs con `required`, asteriscos decorativos con `aria-hidden="true"`, errores marcados con `aria-invalid="true"` y vinculados con `aria-describedby` a `role="alert"`. |
| **RNF-ACC-08** | Alertas y mensajes persistentes | **CONFORME** | Avisos críticos con `role="alert"` (asertivos); avisos de éxito/estado con `role="status"` (`aria-live="polite"`). Sin desaparición automática apresurada. |

---

## 3. Auditoría Detallada por Flujo de Usuario

### 3.1 Flujo 1: Página de Inicio y Presentación (`/`)
- **Hitos Semánticos:** `<header id="main-header">`, `<nav aria-label="Navegación principal">`, `<main id="main-content">`, `<footer id="main-footer">`.
- **Encabezados:** `h1` principal ("Un espacio seguro para entender cómo te sientes"), `h2` oculto para lectores ("Pilares del sistema") y `h3` para cada tarjeta de módulo.
- **Acceso por Teclado:** Botones de "Iniciar Sesión" y "Crear Cuenta" accesibles mediante `Tab` y accionables con `Enter`.

### 3.2 Flujo 2: Acceso Institucional y Login (`/login`)
- **Etiquetas y Formularios:** `htmlFor="email"` vinculado a `id="email"`, `htmlFor="password"` vinculado a `id="password"`.
- **Botón Mostrar Contraseña:** Cuenta con `aria-label` dinámico ("Mostrar contraseña" / "Ocultar contraseña"), `aria-pressed` y `aria-controls="password"`. El icono SVG lleva `aria-hidden="true"`.
- **Mensajes de Error:** Alertas de error de credenciales exponen `role="alert"`.

### 3.3 Flujo 3: Registro Institucional (`/register`)
- **Validación Asistida:** Cada campo obligatorio declara `required` y mensajes de error asociados con `aria-describedby`.
- **Navegación por Teclado:** Foco visible en selector de facultades y botones de envío.

### 3.4 Flujo 4: Recuperación de Contraseña (`/forgot-password` y `/reset-password`)
- **Prevención de Enumeración:** Mensaje accesible de confirmación uniforme con `role="status"`.
- **Controles de Retorno:** Enlaces de retorno al login accesibles con teclado.

### 3.5 Flujo 5: Consentimiento Informado (`/consent`)
- **Casillas de Selección:** Checkboxes accesibles con etiquetas legibles y descripción de alcance clínico/no clínico.
- **Botón de Envío:** Deshabilitado durante la petición con `aria-busy="true"` preservando el foco.

### 3.6 Flujo 6: Dashboards por Rol (`/dashboard/*`)
- **Estructura Modular:** Tarjetas de orientación con borde de contraste $\ge 3:1$ (`border-slate-200`) y texto legible en slate-900.
- **Jerarquía:** Encabezados `h2` y `h3` organizados lógicamente.

### 3.7 Flujo 7: Centro de Privacidad y Revocación (`/privacidad`)
- **Modal de Confirmación de Revocación:** Declara `role="dialog"`, `aria-modal="true"`, `aria-labelledby` y `aria-describedby`.
- **Cierre Asistido:** Botón accesible de cierre con `aria-label="Cerrar modal"` y soporte para tecla `Escape`.

### 3.8 Flujo 8: Panel Administrativo y Métricas (`/admin/*`)
- **Protección Visual y Respeto:** Tablas y métricas k-anónimas con etiquetas textuales (`< 10` y `PROTEGIDO_RESIDUAL`) que no dependen de códigos de color.

---

## 4. Defectos Identificados y Corregidos Durante la Auditoría

| ID Defecto | Ubicación | Severidad | Descripción | Corrección Aplicada |
|---|---|:---:|---|---|
| `DEF-ACC-01` | `apps/web/src/app/privacidad/page.tsx` | Media | El diálogo modal de revocación no se cerraba al presionar la tecla `Escape`, dificultando la navegación asistida por teclado (`RNF-ACC-01`, `RNF-ACC-05`). | Se implementó listener de `keydown` con detección de `Escape` en `useEffect`, permitiendo cerrar el diálogo sin ratón. |
| `DEF-ACC-02` | `apps/web/src/app/page.tsx` | Baja | El contenedor visual con el texto "CM" en el header institucional no tenía `aria-hidden="true"`, provocando lectura redundante en lectores de pantalla (`RNF-ACC-02`, `RNF-ACC-06`). | Se añadió `aria-hidden="true"` al contenedor del isotipo decorativo. |

---

## 5. Conclusión y Veredicto
- **Veredicto:** **APROBADO (CONFORME)**.
- Todos los criterios de accesibilidad `RNF-ACC-01` a `RNF-ACC-08` y las historias `HU-QA-08/CA-01` y `HU-QA-08/CA-02` se encuentran verificados y soportados por 17 pruebas automatizadas libres de defectos bloqueantes.
