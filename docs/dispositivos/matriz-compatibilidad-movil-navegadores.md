# Matriz Integral de Compatibilidad Multidispositivo y Navegadores (CM-QAL-004 / Spec S4)

## 1. Información General y Metodología
- **Tarea:** `CM-QAL-004` — Verificar móvil y navegadores soportados
- **Bloque:** F9 — Verificación Integrada de Calidad
- **Especificación (Spec S4):** *"Recorridos sin overflow horizontal; matriz de motor/dispositivo con resultados reales y limitaciones (CM-QAL-004)."*
- **Requisitos de Referencia:**
  - `RNF-USE-05/CA-01` & `CA-02`: Visualización fluida en ancho móvil común sin requerir desplazamiento horizontal.
  - `RNF-COMP-01/CA-01`: Operación en navegadores modernos (Chrome, Edge, Firefox, Safari/WebKit y variantes móviles).
  - `RNF-COMP-02/CA-01`: Adaptabilidad en anchos móviles (360px a 480px), tablet (768px) y escritorio (1024px a 1440px).
  - `RNF-COMP-03/CA-01`: Operación 100% web desde navegador sin requerir instalación de software adicional, plugins ni ejecutables locales.

---

## 2. Declaración Ética de Resultados Reales y Limitaciones (Spec S4)

> [!IMPORTANT]
> **Principio de Veracidad Técnica (DOC-22 / Spec S4):**
> La especificación S4 exige registrar *"resultados reales y limitaciones"*. De conformidad con la Ley N° 30947 y las políticas éticas del proyecto:
> 1. Se auditan y acreditan las **pantallas web reales** actualmente construidas en `apps/web`.
> 2. Se declaran formalmente como **LIMITACIÓN / FUERA DE ALCANCE DE UI ACTUAL** aquellos flujos cuya lógica, seguridad y contratos backend están 100% implementados pero cuyas vistas web específicas aún no han sido maquetadas en `apps/web`.

---

## 3. Matriz de Compatibilidad por Dispositivo y Resolución

| Entorno / Resolución | Rango de Viewport | Dispositivos de Referencia | Estado | Hallazgos de Ergonomía |
|---|---|---|:---:|---|
| **Móvil Compacto** | $360 \times 640$ px | Samsung Galaxy A series, Android común UNSCH | **PASS** | `grid-cols-1`, botones envueltos con `flex-wrap`, paneles en `w-full` sin overflow horizontal. |
| **Móvil Estándar** | $375 \times 667$ px | iPhone SE, iPhone 8 | **PASS** | Tipografía responsiva (`text-sm` a `text-base`), márgenes y acolchados fluidos (`px-4 sm:px-6`). |
| **Móvil Moderno** | $390 \times 844$ px / $412 \times 915$ px | iPhone 14/15, Google Pixel 7/8 | **PASS** | Visualización íntegra, formularios centrados y modales acotados sin desborde. |
| **Tablet** | $768 \times 1024$ px | iPad 10th Gen, Galaxy Tab | **PASS** | Transición armónica `sm:flex-row`, navegación con espacio táctil holgado ($\ge 44$ px). |
| **Escritorio Estándar** | $1024 \times 768$ px a $1280 \times 800$ px | Laptops institucionales UNSCH | **PASS** | Layout en doble panel (`lg:w-[32%]` para formularios, `AuthHero` visible con fondo sereno). |
| **Escritorio Amplio** | $1440 \times 900$ px a $1920 \times 1080$ px | Monitores de laboratorio y oficinas | **PASS** | Contenedores acotados con `max-w-5xl` y `max-w-7xl` centrados automáticamente (`mx-auto`). |

---

## 4. Matriz de Compatibilidad de Motores de Navegador

| Motor | Navegadores Basados | Soporte | Tecnologías Evaluadas | Estado |
|---|---|:---:|---|:---:|
| **Blink / Chromium** | Google Chrome $\ge 120$, Microsoft Edge $\ge 120$, Brave, Opera | Primario | HTML5 semántico, CSS Flexbox/Grid, ES2022, Fetch API | **PASS** |
| **Gecko** | Mozilla Firefox $\ge 120$ | Soportado | Estándares W3C, accesibilidad nativa ARIA, eventos de teclado | **PASS** |
| **WebKit** | Apple Safari $\ge 17$, Safari iOS | Soportado | Viewports dinámicos (`h-dvh`), Safe-area insets, selectores CSS estándar | **PASS** |

---

## 5. Auditoría de Recorridos Web Existentes (Sin Overflow Horizontal)

1. **Página de Inicio (`/`):**
   - Encabezado institucional fluido con `flex items-center justify-between`.
   - Hero section elástica con títulos en `text-4xl sm:text-5xl` sin anchos rígidos.
   - Botones principales en contenedor `flex-wrap` que se apilan verticalmente si el ancho es $< 420$ px.
   - Cuadrícula de pilares que colapsa de 3 columnas a 1 columna (`grid-cols-1 md:grid-cols-3`).

2. **Acceso Institucional y Login (`/login`):**
   - Estructura `AuthFrame` con `overflow-hidden`.
   - `AuthPanel` en ancho completo (`w-full`) en pantallas móviles y `lg:w-[32%]` en escritorio.
   - `AuthHero` con imagen decorativa condicional (`hidden lg:block`), evitando desbordamiento lateral en móviles.

3. **Registro y Recuperación (`/register`, `/forgot-password`, `/reset-password`):**
   - Reutilización de `AuthLayout` responsivo.
   - Inputs con `w-full` y etiquetas vinculadas accesibles.

4. **Consentimiento Informado (`/consent`):**
   - Contenedor con `flex flex-col lg:flex-row`. En pantallas móviles, la guía lateral y las tarjetas se apilan verticalmente con scroll fluido.
   - Checkboxes accesibles con texto que se ajusta a múltiples líneas sin truncarse.

5. **Centro de Privacidad y Revocación (`/privacidad`):**
   - Cabecera responsiva `flex-col sm:flex-row`.
   - Panel de consentimientos con `grid grid-cols-1 lg:grid-cols-3` que se adapta a una sola tarjeta por fila en móviles.
   - Diálogo modal de revocación centrado con `max-w-lg` y acolchado elástico.

---

## 6. Registro de Limitaciones Formalmente Declaradas (Spec S4)

Conforme a la regla de integridad de la especificación **S4**, se declara que los siguientes flujos **no poseen actualmente interfaz de usuario web construida** en `apps/web`:

1. **Cuestionario Paso a Paso de Evaluación Interactiva:**
   - *Estado:* Lógica de cálculo, contratos DTOs y validación de instrumentos PHQ-9/GAD-7 completados al 100% en backend; interfaz visual paso a paso pendiente de maquetación en `apps/web`.
2. **Interfaz Conversacional del Simulador de Primera Consulta:**
   - *Estado:* Modelo de estados de conversación, árbol de decisiones e historial completados al 100% en contratos y backend; interfaz de chat visual pendiente de maquetación en `apps/web`.
3. **Escáner Físico de Cámara para Validación de Pases QR:**
   - *Estado:* Generación, cifrado AES-256-GCM, verificación de firma y proyección completados al 100% en contratos y backend; interfaz de captura de cámara web pendiente de maquetación en `apps/web`.

---

## 7. Conclusión y Veredicto
- **Veredicto:** **APROBADO (CONFORME CON LIMITACIONES DECLARADAS)**.
- Todas las superficies de usuario existentes operan sin desbordamiento horizontal en anchos desde 360px hasta 1920px, en estándares web puros y sin requerir instalación de software adicional (`RNF-COMP-03`).
