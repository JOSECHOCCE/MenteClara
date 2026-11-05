# Guion de Demostración Técnica y Plan B de Contingencia — CampusMente v2

| Campo | Valor |
|---|---|
| **Código** | GUIA-OPS-008-DEMO |
| **Versión** | 2.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-008 (Bloque F10) |
| **Requisitos Trazables** | HU-QA-10 (CA-01, CA-02), DOC-19, DOC-16 §13, Spec S7 |

---

## 1. Propósito y Marco de la Demostración

Este documento define el guion oficial, cronometrado y probado para la sustentación y demostración técnica de **CampusMente v2** ante el docente y la comunidad académica.

### Objetivos Clave de la Demostración:
1. Demostrar que el sistema resuelve una barrera de acceso real hacia la atención presencial de salud mental en la UNSCH.
2. Evidenciar que la plataforma genera **orientaciones sintomáticas basadas en reglas y escalas validadas**, jamás diagnósticos clínicos automatizados.
3. Demostrar el **control riguroso de la inteligencia artificial**: Gemini no evalúa crisis, no recibe datos clínicos no autorizados y conmuta a fallback seguro sin caerse.
4. Mostrar la **defendibilidad arquitectónica**: Next.js 14, NestJS 10, PostgreSQL + pgvector, aislamiento clínico garantizado para administradores (RNF-SEC-01) y pases QR criptográficamente opacos.

> 🧪 **Invariante de Demostración (HU-QA-10/CA-01):** Toda la demostración se realiza exclusivamente con cuentas, evaluaciones y pases **ficticios/sintéticos**. Jamás se introducen datos personales reales de estudiantes.

---

## 2. Cuentas y Entorno Sintético

| Rol | Correo de Acceso Demo | Contraseña Demo | Propósito en la Exposición |
|---|---|---|---|
| **Estudiante** | `studentA@example.test` | `DemoStudent2026!` | Flujo completo de autoevaluación, consentimiento, QR y recorrido. |
| **Psicólogo** | `psychologistA@example.test` | `DemoPsycho2026!` | Validación en consultorio del código QR opaco. |
| **Revisor Clínico** | `reviewerA@example.test` | `DemoReview2026!` | Supervisión de contenidos de psicoeducación aprobados. |
| **Administrador** | `adminA@example.test` | `DemoAdmin2026!` | Consola técnica, auditoría inmutable y prueba de aislamiento clínico. |

---

## 3. Guion de Demostración en 6 Etapas Ordenadas

```mermaid
flowchart LR
    E1["1. Portada y Banner Demo"] --> E2["2. Caso Ordinario (Estudiante)"]
    E2 --> E3["3. Caso Crítico (Crisis)"]
    E3 --> E4["4. Simulador Presencial"]
    E4 --> E5["5. Consulta Profesional"]
    E5 --> E6["6. Consola Admin (Aislamiento)"]
```

### Etapa 1: Portada Institucional y Banner de Demostración (2 min)
- **Ruta:** `/`
- **Acción:** Abrir la página principal en el navegador.
- **Narrativa:** Resaltar el propósito institucional para la UNSCH, el diseño visual accesible y el banner superior que certifica que el entorno opera con datos ficticios para demostración académica.

### Etapa 2: Caso Ordinario de Estudiante (5 min)
- **Ruta:** `/login` -> `/consent` -> `/dashboard/student` -> `/autoevaluacion`
- **Acción:**
  1. Iniciar sesión como `studentA@example.test`.
  2. Mostrar la aceptación del consentimiento informado conforme a la Ley N° 29733.
  3. Completar el cuestionario PHQ-9 con respuestas moderadas (puntaje obtenido: 8/27, malestar emocional leve).
  4. Mostrar la devolución orientativa: pautas de higiene de sueño y recordatorio ético de no diagnóstico.
  5. Generar el **Pase QR de Atención Presencial** opaco con validez de 24 horas.

### Etapa 3: Caso Crítico — Protocolo de Crisis (3 min)
- **Ruta:** `/autoevaluacion`
- **Acción:**
  1. Demostrar la respuesta en el ítem 9 del PHQ-9 con puntuación mayor a cero (pensamientos de autolesión).
  2. **Resultado Observable:** El sistema bloquea de inmediato la invocación a la IA generativa y despliega de forma prioritaria la pantalla de ayuda humana con los números validados:
     - **Línea 113 Salud Mental Minsa** (24/7 gratuito).
     - **Central de Bienestar UNSCH** (`066-312230` / Comedor Universitario).
     - **SAMU** (`106`).

### Etapa 4: Simulador Presencial y Recorrido Universitario (3 min)
- **Ruta:** `/recorrido` (desde `/dashboard/student`)
- **Acción:** Mostrar la guía visual del estudiante sobre qué esperar en su primera visita a la posta médica de la UNSCH, reduciendo el estigma y la ansiedad anticipatoria.

### Etapa 5: Consulta Profesional por Psicólogo Autorizado (4 min)
- **Ruta:** `/dashboard/psychologist` -> `/pacientes`
- **Acción:**
  1. Cerrar sesión e ingresar como `psychologistA@example.test`.
  2. Demostrar la lectura o ingreso del token QR generado en la Etapa 2.
  3. Visualizar los indicadores estructurados (puntaje 8, síntomas seleccionados voluntariamente).
  4. Demostrar que el psicólogo no tiene acceso a otros estudiantes que no hayan generado o compartido un pase activo.

### Etapa 6: Consola Administrativa y Garantía de Aislamiento Clínico (3 min)
- **Ruta:** `/dashboard/admin` -> `/admin/usuarios`
- **Acción:**
  1. Iniciar sesión como `adminA@example.test`.
  2. Mostrar la gestión de cuentas y la traza de auditoría de eventos técnicos.
  3. **Demostración de Aislamiento Clínico (RNF-SEC-01):** Mostrar que el panel administrativo no cuenta con botones, endpoints ni vistas para consultar respuestas individuales de cuestionarios ni notas clínicas de los estudiantes.

---

## 4. Plan B de Exposición ante Contingencias Técnicas

| Evento Imprevisto | Causa Posible | Plan B Inmediato de Demostración |
|---|---|---|
| **Corte de Internet o API Gemini Caída** | Falla de conectividad o cuota de API excedida. | El backend conmuta automáticamente a `GeminiFallbackService`. Demostrar que los cálculos psicométricos (PHQ-9/GAD-7) y la entrega de orientaciones seguras continúan operando al 100% en modo local. |
| **Fallo en Hosting Remoto / Despliegue en la Nube** | Latencia externa o caída del servidor cloud. | Levantar la instancia Docker local pre-probada en la máquina del expositor: `docker compose up -d` en `localhost:3000`. |
| **Cámara no reconoce el código QR** | Iluminación de la sala o reflejo en la pantalla móvil. | Seleccionar la opción de "Ingreso Manual de Token" en la consola del psicólogo e introducir el token alfanumérico. |
| **Base de Datos Demo Inconsistente** | Alteración imprevista de datos durante pruebas previas. | Ejecutar en terminal la restauración instantánea del snapshot sintético: `node scripts/db-backup-restore.mjs --action restore --file backups/backup-demo-seed.json` (RTO < 2 minutos). |

---

## 5. Herramienta de Ensayo Sintético Automatizado (`scripts/demo-drill.mjs`)

Antes de la presentación presencial, ejecutar el ensayo integral automatizado para verificar que todas las etapas se encuentran 100% funcionales:

```bash
# Ejecutar ensayo automatizado de las 7 etapas del guion
node scripts/demo-drill.mjs
```

**Salida Esperada:**
```text
[CampusMente Demo Rehearsal] [EXITO] 100% de las 7 etapas del guion APROBADAS sin PASS anticipado.
```

