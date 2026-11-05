# Manual de Usuario: Portal del Estudiante — CampusMente v2

| Campo | Valor |
|---|---|
| **Código** | MAN-OPS-008-EST |
| **Versión** | 2.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-008 (Bloque F10) |
| **Requisitos Trazables** | HU-QA-10, DOC-17, RNF-USE-01, RNF-USE-02, Spec S7 |

---

## 1. Propósito y Límites Éticos del Sistema

Bienvenido a **CampusMente**, una plataforma web de detección temprana, orientación psicológica y puente hacia la atención presencial diseñada para la comunidad universitaria de la **Universidad Nacional de San Cristóbal de Huamanga (UNSCH)**.

### Compromisos Éticos e Invariantes:
- **No es un diagnóstico clínico**: Los resultados orientativos generados reflejan niveles de sintomatología emocional y jamás sustituyen una evaluación clínica profesional realizada por un psicólogo colegiado.
- **Privacidad y confidencialidad garantizada**: Tus respuestas son privadas y confidenciales; el personal administrativo y docente **no tiene acceso** a tus cuestionarios.
- **Sin prescripción médica**: La plataforma no receta medicamentos ni tratamientos psiquiátricos.
- **Atención de crisis humana**: Si estás atravesando una emergencia emocional grave, el sistema te conectará de inmediato con canales humanos directos y no con respuestas automáticas de inteligencia artificial.

---

## 2. Mapa de Rutas Reales de la Aplicación

| Ruta en Navegador | Pantalla / Módulo | Funcionalidad Principal |
|---|---|---|
| `/` | Landing Institucional | Portada, banner de entorno seguro con datos sintéticos y acceso al sistema. |
| `/login` | Inicio de Sesión | Autenticación estudiantil mediante correo institucional y contraseña o Google OIDC. |
| `/register` | Registro de Estudiante | Creación de cuenta con validación de contraseña segura (mínimo 8 caracteres, mayúscula, minúscula y número). |
| `/consent` | Consentimiento Informado | Aceptación explícita de términos y política de privacidad (Ley N° 29733). |
| `/dashboard/student` | Panel Principal del Estudiante | Vista central de bienvenida, acceso a autoevaluaciones y guía presencial. |
| `/privacidad` | Centro de Privacidad | Consulta de consentimientos vigentes y ejercicio de derechos de autodeterminación informativa. |

---

## 3. Flujo Paso a Paso para el Estudiante

```mermaid
flowchart TD
    A["1. Inicio de Sesión (/login)"] --> B["2. Consentimiento Informado (/consent)"]
    B --> C["3. Panel Estudiantil (/dashboard/student)"]
    C --> D["4. Autoevaluación Orientativa (PHQ-9 / GAD-7)"]
    D --> E{"¿Puntaje Crítico en Ítem 9?"}
    E -- "Sí (Señal de Riesgo)" --> F["5A. Protocolo de Crisis Humano (Línea 113 / UNSCH)"]
    E -- "No (Ordinario)" --> G["5B. Resultados Orientativos + Pautas de Psicoeducación"]
    G --> H["6. Emisión de Pase QR Opaco para Consulta Presencial"]
```

### Paso 1: Acceso Seguro al Sistema
Ingresa a `/login` con tus credenciales universitarias demo (`studentA@example.test` para la demostración académica). El sistema utiliza sesiones autenticadas mediante cookies seguras `HttpOnly` y protección CSRF.

### Paso 2: Aceptación del Consentimiento Informado
Antes de responder cualquier cuestionario, el sistema requiere tu consentimiento explícito en `/consent`. Puedes aceptar los términos generales y, de forma optativa, el uso de orientación asistida por IA.

### Paso 3: Realización de la Autoevaluación
Accede a la autoevaluación desde `/dashboard/student`:
- Cuestionarios estructurados estandarizados: **PHQ-9** (tamizaje de malestar depresivo, 9 preguntas) y **GAD-7** (tamizaje de ansiedad, 7 preguntas).
- Escala de frecuencias: *0: Ningún día*, *1: Varios días*, *2: Más de la mitad de los días*, *3: Casi todos los días*.

### Paso 4: Interpretación de Resultados Orientativos
Al finalizar, recibirás una devolución inmediata:
- Clasificación de nivel sintomático (Mínimo, Leve, Moderado, Severo).
- Recomendaciones de autocuidado psicoeducativo (higiene del sueño, pausas activas, manejo del estrés académico).
- Recordatorio permanente: *"Esta orientación no constituye un diagnóstico médico"*.

### Paso 5: Generación del Pase QR Opaco
Si deseas acudir al consultorio de psicología de la UNSCH:
- Puedes generar un **Pase QR de Atención Presencial**.
- El código QR contiene un token criptográfico opaco aleatorio (sin datos legibles ni identificadores personales).
- El pase tiene una vigencia limitada (TTL por defecto: 24 horas) y puede ser revocado en cualquier momento desde tu panel.

### Paso 6: Atención ante Señales de Crisis
Si en el cuestionario marcas una puntuación mayor a cero en el ítem 9 (pensamientos de autolesión):
- El sistema suspende inmediatamente cualquier módulo conversacional de IA.
- Se presenta de forma prioritaria la pantalla de emergencia con los teléfonos de ayuda:
  - **Línea 113 Salud Mental Minsa**: Opción 5 (Llamada telefónica gratuita nacional 24/7).
  - **Oficina de Bienestar Universitario UNSCH**: Teléfono directo `066-312230` (Comedor Universitario).
  - **SAMU**: Teléfono `106` para emergencias médicas.

