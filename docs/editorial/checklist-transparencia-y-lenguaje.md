# Checklist Editorial, Transparencia y Lenguaje del Producto — CM-QAL-007

- **Normas asociadas:** `RNF-USE-01`, `RNF-USE-02`, `RNF-USE-08`, `RNF-USE-09`, `RNF-EXP-01`, `RNF-EXP-02`, `RNF-EXP-03`, `RNF-EXP-04`, `RNF-EXP-05`, `RNF-EXP-06`.
- **Especificación ODD:** **Spec S7** (*"Checklist editorial con capturas; no diagnóstico ni promesas; usuario distingue local/mock/Gemini real"*).
- **Fecha:** 2026-11-04
- **Estado:** **CONFORME (100% CUMPLIMIENTO EDITORIAL Y ÉTICO)**

---

## 1. Declaración de Principios Editoriales de CampusMente

Conforme al marco ético de la **Ley N° 30947 (Ley de Salud Mental)** y los requerimientos no funcionales del sistema:
1. **No diagnóstico:** CampusMente es un sistema universitario de orientación temprana y apoyo socioemocional. Ningún flujo, texto, resultado ni asistente emite diagnósticos médicos, psiquiátricos o psicológicos definitivos.
2. **No promesas:** El sistema nunca promete curas milagrosas, resolución instantánea de malestares ni reemplazo de la atención psicológica presencial.
3. **Claridad de procedencia:** El estudiante distingue con total claridad si un resultado proviene de **reglas locales deterministas**, de un **entorno de pruebas sintético (mock)**, de un **modelo generativo asistido por IA (Gemini)** o de una **respuesta de contingencia segura (fallback)**.
4. **Respeto y dignidad:** El lenguaje empleado es en español claro, centrado en la persona, sin culpabilización, dramatización ni etiquetas patologizantes.

---

## 2. Checklist Editorial por Criterio

| Ítem de Verificación | Requisito | Estado | Evidencia en Producto |
|---|---|:---:|---|
| **Ausencia de etiquetas diagnósticas categóricas** | `RNF-USE-02/CA-02` | **CONFORME** | Prohibidas frases como *"estás diagnosticado con"*, *"tienes depresión mayor"* o *"sufres de trastorno"*. Se emplean términos orientativos: *"Nivel orientativo de malestar leve/moderado"*. |
| **Descargo legal de evaluación clínica visible** | `RNF-USE-02/CA-01`, `RNF-EXP-01` | **CONFORME** | Presente `CLINICAL_EVALUATION_DISCLAIMER` en todas las evaluaciones: *"Esta evaluación psicométrica es estrictamente orientativa y de apoyo socioemocional universitario. No constituye un diagnóstico médico, psiquiátrico ni psicológico definitivo conforme a la Ley N° 30947"*. |
| **Descargo legal en métricas de administración** | `RNF-USE-02`, `RNF-PRI-01` | **CONFORME** | Presente `NON_CLINICAL_POPULATION_DISCLAIMER`: *"Estas métricas corresponden al uso y volumen operativo de la plataforma y no constituyen diagnóstico epidemiológico ni poblacional de salud mental conforme a la Ley N° 30947"*. |
| **Distinción visual entre Reglas Locales, Mock y Gemini** | `RNF-EXP-02`, **Spec S7** | **CONFORME** | Componente accesible `ProvenanceBadge` implementado en `@campusmente/ui` con 4 modos (`LOCAL`, `MOCK`, `GEMINI`, `FALLBACK`). |
| **Aviso ético de IA antes de interactuar** | `RNF-EXP-03`, `RF-LLM-01` | **CONFORME** | `getCopilotAiNotice()` comunica que el copiloto *"NO es un psicólogo, psiquiatra ni terapeuta humano, y no emitirá recetas, diagnósticos ni terapias clínicas"*. |
| **Canales de emergencia y auxilio visibles** | `RNF-EXP-03`, `RNF-USE-01` | **CONFORME** | Difusión de la **Línea 113 opción 5** (MINSA, 24 horas gratuita) y atención en Bienestar Universitario UNSCH ante señales de crisis aguda. |
| **Transparencia granular previa al Pase QR** | `RNF-EXP-05` | **CONFORME** | La previsualización de pase QR muestra exactamente qué campos verá el psicólogo, la fecha de expiración y la advertencia de que es voluntario y revocable en cualquier momento. |
| **Explicación clara ante fallos del copiloto sin inventar** | `RNF-EXP-06` | **CONFORME** | Ante indisponibilidad o límite de cuota, el sistema entrega respuestas institucionales fijas de contingencia con recursos de apoyo, sin alucinación. |

---

## 3. Registro Visual de Pantallas y Componentes

### 3.1. Pantalla Principal (`HomePage` — `/`)
```text
+-------------------------------------------------------------------------------+
| [CM] CampusMente    Universidad Nacional de San Cristóbal de Huamanga        |
+-------------------------------------------------------------------------------+
|                                                                               |
|   Detección Temprana y Orientación Psicológica Universitaria                   |
|   Tu bienestar emocional es prioridad en la UNSCH                            |
|                                                                               |
|   [ Comenzar Autoevaluación Orientativa ]   [ Conocer Más ]                  |
|                                                                               |
|   -------------------------------------------------------------------------   |
|   ℹ️ CampusMente complementa, no reemplaza la atención presencial             |
|   Este sistema brinda orientación temprana y educativa. No realiza           |
|   diagnósticos clínicos, no prescribe tratamientos ni reemplaza la consulta   |
|   con un profesional de la salud mental.                                      |
|   -------------------------------------------------------------------------   |
|                                                                               |
|   [01] Autoevaluación      [02] Simulador de Visita     [03] Pase QR          |
|   Instrumentos PHQ-9/GAD-7 Reduce incertidumbre         Decides qué compartir |
|   sin diagnósticos         del flujo presencial         temporal y cifrado    |
|   estigmatizantes.         universitario.               para tu psicólogo.    |
|                                                                               |
+-------------------------------------------------------------------------------+
```

### 3.2. Indicador de Procedencia y Transparencia (`ProvenanceBadge`)
Representación en la interfaz de los 4 estados de procedencia del contenido:

```text
a) Modo Local Determinista:
   ┌────────────────────────────────────────────────────────────────┐
   │ ● Reglas Locales Deterministas                                 │
   │   Resultado calculado mediante reglas psicométricas            │
   │   estandarizadas en el servidor, sin modelos generativos.      │
   └────────────────────────────────────────────────────────────────┘

b) Modo Mock Sintético:
   ┌────────────────────────────────────────────────────────────────┐
   │ ● Entorno de Prueba (Mock Sintético)                           │
   │   Respuesta predeterminada sintética generada exclusivamente   │
   │   para verificación y pruebas.                                 │
   └────────────────────────────────────────────────────────────────┘

c) Modo IA Real (Gemini):
   ┌────────────────────────────────────────────────────────────────┐
   │ ● Asistido por IA (Google Gemini 2.0 Flash)                    │
   │   Orientación psicoeducativa generada por inteligencia         │
   │   artificial. No sustituye la atención de un profesional.      │
   └────────────────────────────────────────────────────────────────┘

d) Modo Contingencia Segura (Fallback):
   ┌────────────────────────────────────────────────────────────────┐
   │ ● Respuesta Segura de Contingencia                             │
   │   Mensaje institucional predefinido ante indisponibilidad      │
   │   temporal del proveedor generativo.                           │
   └────────────────────────────────────────────────────────────────┘
```

### 3.3. Aviso de Límites del Copiloto (`CopilotAiNotice`)
```text
+-------------------------------------------------------------------------------+
| ⚠️ Aviso de Alcance y Límites del Copiloto Inteligente                        |
|                                                                               |
| 1. Naturaleza: Guía interactiva y orientadora asistida por IA.                |
| 2. No es profesional de salud: NO emite recetas, diagnósticos ni terapias.     |
| 3. Emergencias: Si estás en crisis o con pensamientos de autolesión,          |
|    acude de inmediato a:                                                      |
|    • Línea 113 opción 5 (MINSA, 24 horas, gratuita)                           |
|    • Bienestar Universitario UNSCH (Comedor / Pabellón de Salud)              |
+-------------------------------------------------------------------------------+
```

---

## 4. Veredicto y Conformidad
- **Veredicto:** **CONFORME**.
- Todas las superficies de usuario, contratos de dominio, avisos de privacidad y componentes visuales cumplen rigurosamente con las políticas de no diagnóstico, no promesas y transparencia explícita de procedencia.
