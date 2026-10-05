# Sistema de Diseño Visual — CampusMente

| Documento                      | DESIGN.md                                               |
| ------------------------------ | ------------------------------------------------------- |
| **Proyecto**                   | CampusMente (UNSCH)                                     |
| **Enfoque**                    | Prototipos Stitch + Componentes Tailwind CSS en Next.js |
| **Normativa de Accesibilidad** | WCAG 2.1 Nivel AA                                       |
| **Estado**                     | Base Fundacional F0                                     |

---

## 1. Filosofía y Principios Visuales

El propósito de CampusMente es ayudar a los estudiantes universitarios de la UNSCH a reconocer señales tempranas de malestar psicológico y preparar su acercamiento voluntario al servicio presencial de psicología.

1. **Calma, confianza y claridad:** La interfaz evita estilos fríos o burocráticos, así como metáforas gráficas alarmistas. Se priorizan tonos cálidos y tranquilos que reducen la ansiedad ante la primera consulta.
2. **Aislamiento del color rojo:** El color rojo/carmesí se reserva **exclusivamente** para el protocolo de crisis, advertencias de emergencia o errores críticos de validación. Nunca se utiliza para resultados ordinarios de cuestionarios, evitando etiquetar al estudiante de forma estigmatizante.
3. **Control y transparencia del estudiante:** Cada pantalla comunica claramente el propósito de los datos, el consentimiento y el carácter voluntario y orientativo (no diagnóstico) del sistema.
4. **Diseño Desktop accesible:** El sistema está orientado exclusivamente a estaciones de trabajo de escritorio universitarias. Las evaluaciones, simulador y pase QR deben completarse sin esfuerzo en resoluciones ≥ 1024px, con foco visible y soporte completo de navegación por teclado.

---

## 2. Tokens de Color

### Primario — Teal Tranquilo (Identidad y navegación)

- `campus-teal-50`: `#f0fdfa` (Fondos sutiles, banners)
- `campus-teal-100`: `#ccfbf1` (Insignias suaves)
- `campus-teal-500`: `#14b8a6` (Interacciones y bordes activos)
- `campus-teal-600`: `#0d9488` (Botones primarios, contraste accesible)
- `campus-teal-700`: `#0f766e` (Hover en botones primarios)
- `campus-teal-900`: `#134e4a` (Texto sobre fondos claros)

### Neutrales — Pizarra y Superficies

- `campus-slate-50`: `#f8fafc` (Fondo de página principal)
- `campus-slate-100`: `#f1f5f9` (Tarjetas y contenedores)
- `campus-slate-200`: `#e2e8f0` (Bordes sutiles)
- `campus-slate-500`: `#64748b` (Texto secundario y placeholders)
- `campus-slate-700`: `#334155` (Texto regular con alto contraste)
- `campus-slate-900`: `#0f172a` (Encabezados y texto principal)

### Crítico / Crisis — Carmesí / Rose (Protocolo de Crisis Exclusivo)

- `campus-crisis-50`: `#fff1f2` (Fondo de banner de crisis)
- `campus-crisis-100`: `#ffe4e6` (Borde de advertencia prioritaria)
- `campus-crisis-600`: `#e11d48` (Botón de ayuda inmediata y llamadas de emergencia)
- `campus-crisis-700`: `#be123c` (Hover en acción de crisis)
- `campus-crisis-900`: `#881337` (Texto destacado de alerta prioritaria)

### Advertencia / Orientativo Moderado — Ámbar Cálido

- `campus-amber-50`: `#fffbeb` (Fondo informativo)
- `campus-amber-500`: `#f59e0b` (Indicador moderado)
- `campus-amber-700`: `#b45309` (Texto de recomendación)

---

## 3. Tipografía y Jerarquía

- **Pila tipográfica:** `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Jerarquía:**
  - `H1`: 32px – 48px, `font-extrabold`, `leading-tight`, único por vista.
  - `H2`: 24px – 30px, `font-bold`.
  - `H3`: 18px – 20px, `font-semibold`.
  - `Body`: 14px – 16px, `leading-relaxed` (mínimo 1.5 de interlineado).
  - `Small / Helper`: 12px – 13px, `text-slate-500`.

---

## 4. Componentes Base y Accesibilidad (WCAG 2.1 AA)

| Componente         | Rol semántico                    | Comportamiento accesible                                                                                               |
| ------------------ | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Button**         | `<button>`                       | Foco visible (`ring-2 ring-offset-2 ring-teal-500`), estado `aria-busy` durante carga, deshabilitado explícito.        |
| **Input**          | `<input>`                        | Etiqueta `<label htmlFor="id">` siempre presente, `aria-invalid` ante error, error enlazado por `aria-describedby`.    |
| **Alert**          | `role="alert"` o `role="status"` | Las alertas de crisis usan `role="alert"` (asertivo) para lectores de pantalla; las informativas usan `role="status"`. |
| **Modal / Dialog** | `role="dialog"`                  | Foco atrapado, escape para cerrar, `aria-modal="true"`, encabezado enlazado con `aria-labelledby`.                     |
| **Card**           | `<article>` o `<section>`        | Contenedor con borde accesible (contraste mínimo 3:1 frente al fondo).                                                 |

---

## 5. Referencia a Prototipos Stitch

Los flujos han sido concebidos y traducidos a componentes revisados según los siguientes prototipos de referencia:

1. `STITCH-PRT-01`: Pantalla de inicio institucional y bienvenida sin login previo (orientación sobre el servicio).
2. `STITCH-PRT-02`: Flujo de consentimiento informado previo al cuestionario.
3. `STITCH-PRT-03`: Formulario estructurado PHQ-9 / GAD-7 con opciones de escala Likert accesibles por teclado.
4. `STITCH-PRT-04`: Pantalla de intercepción prioritaria ante señal crítica (independiente de IA).
5. `STITCH-PRT-05`: Simulador interactivo de los 7 pasos presenciales en la universidad.
6. `STITCH-PRT-06`: Generador y vista previa del pase QR voluntario con token aleatorio.
