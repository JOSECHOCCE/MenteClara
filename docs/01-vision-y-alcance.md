# 01 — Visión, Propósito Institucional y Alcance del Sistema

| Metadato | Detalle |
|---|---|
| **Sistema** | **MenteClara UNSCH** (*CampusMente v2 — Clean Slate*) |
| **Institución Objetivo** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) — Ayacucho, Perú |
| **Unidad Vinculada** | Oficina General de Bienestar Universitario (OGBU) — Servicio de Psicología / Psicopedagogía |
| **Asignatura** | Arquitectura de Software — Proyecto Final de Ingeniería |
| **Responsable** | Jose Manuel Chocce Yaranga (Escuela Profesional de Ingeniería de Sistemas — FIMGC) |
| **Versión Documental** | `2.0.0` |
| **Arquitectura Base** | Hexagonal (*Ports & Adapters*) *Cloud-Agnostic* + *Event-Driven Compound AI* (`$0`/mes) |

---

## 1. Propósito del Documento

Este documento establece la **definición ejecutiva, clínica-operativa e institucional** de **MenteClara UNSCH (`v2`)**: el problema real que resuelve dentro de la comunidad estudiantil de la Universidad Nacional de San Cristóbal de Huamanga, su tesis de valor basada en **Inteligencia Artificial Compuesta y Psicometría Determinista**, las fronteras exactas del sistema (qué hace y qué se excluye deliberadamente), los tres roles de usuario y las reglas éticas innegociables que gobiernan toda decisión de arquitectura e implementación.

---

## 2. Contexto Institucional y Problemática Real en la UNSCH

En la **UNSCH** (Ciudad Universitaria de Pampa del Arco, Ayacucho), miles de estudiantes pertenecientes a **9 facultades y 28 escuelas profesionales** enfrentan factores de alta carga psicosocial y académica: migración desde provincias o zonas rurales, presión económica, sobrecarga en semanas de exámenes parciales/finales, alteraciones severas del sueño, sintomatología ansiosa y episodios depresivos.

Pese a que la universidad cuenta con atención psicológica presencial a través de **Bienestar Universitario (OGBU)**, existen **cuatro brechas estructurales** que impiden una intervención oportuna:

1. **Desconocimiento operativo y fricción de acceso:** Muchos estudiantes desconocen dónde queda exactamente el consultorio psicológico en la Ciudad Universitaria, qué requisitos llevar (carné universitario, ficha de matrícula o DNI), en qué horario hay atención efectiva hoy y cuál es el flujo presencial para solicitar atención.
2. **Estigma y detección tardía:** El estudiante suele normalizar el agotamiento académico, el insomnio o la ansiedad hasta llegar a crisis agudas o deserción académica, por temor a ser juzgado o por no contar con un espacio privado de orientación temprana disponible 24/7 desde su teléfono móvil.
3. **Ausencia de contención inmediata para riesgo leve/moderado:** Cuando el malestar es leve o situacional (por ejemplo, bloqueo previo a una exposición o crisis de ansiedad nocturna), el estudiante requiere **micro-intervenciones guiadas basadas en evidencia** en ese preciso instante, no únicamente una recomendación genérica.
4. **Pérdida de tiempo valioso en la primera entrevista presencial y ceguera institucional:** Cuando el estudiante finalmente acude al psicólogo de Bienestar Universitario, los primeros **15 a 20 minutos** de consulta se consumen reconstruyendo síntomas básicos y desencadenantes recientes; en paralelo, la universidad carece de indicadores epidemiológicos **anónimos y en tiempo real por facultad y escuela profesional** para focalizar talleres preventivos.

---

## 3. Visión de la Solución: ¿Qué es MenteClara UNSCH?

**MenteClara UNSCH** es una **Aplicación Web Progresiva (*PWA Mobile-First*) respaldada por una Arquitectura Distribuida Orientada a Eventos e IA Compuesta** que actúa como un **ecosistema de detección temprana, acompañamiento breve y puente preclínico** entre el estudiante y el Servicio de Psicología de Bienestar Universitario UNSCH.

A diferencia de un formulario estático tradicional o de un chatbot genérico sin control clínico, MenteClara UNSCH integra **tres capacidades sinérgicas**:

- **Precisión determinista (`0%` alucinación):** Puntúa con exactitud matemática cinco dimensiones de bienestar universitario (*Ansiedad GAD-7, Estado de Ánimo PHQ-9, Burnout/Estrés Académico, Calidad de Sueño y Riesgo Agudo*) e intercepta emergencias de forma inmediata mediante un cortafuegos determinista.
- **Comprensión contextual con IA de alto razonamiento:** Analiza de forma asíncrona la interacción entre los puntajes psicométricos, el ciclo académico, los estresores universitarios reportados y guías psicoeducativas indexadas vectorialmente (`RAG` en `pgvector`), generando tanto una devolución empática para el estudiante como una **Síntesis Preclínica Orientativa** de lectura en 10 segundos para el psicólogo.
- **Continuidad práctica sin burocracia artificial:** En lugar de competir ni duplicar la gestión administrativa interna de turnos de la UNSCH, entrega una **Guía Visual Ilustrada Paso a Paso** (servida por CDN global), herramientas interactivas inmediatas de autorregulación y un **Pase Discreto Cifrado (`AES-256-GCM`) con código QR y código corto de 6 caracteres** que el estudiante presenta voluntariamente en su atención presencial.

---

## 4. Población Académica Objetivo (Catálogo Institucional UNSCH)

El sistema modela explícitamente la estructura académica oficial de la **UNSCH** para contextualizar factores de estrés académico y alimentar el Mapa de Calor Institucional bajo anonimato estadístico ($k \ge 10$):

| Código | Facultad UNSCH | Escuelas Profesionales Representativas |
|---|---|---|
| `FIMGC` | Facultad de Ingeniería de Minas, Geología y Civil | Ingeniería de Sistemas (`IS`), Ingeniería Civil (`IC`), Ingeniería de Minas (`IM`), Ciencias Físico-Matemáticas (`CFM`) |
| `FCEAC` | Facultad de Ciencias Económicas, Administrativas y Contables | Administración de Empresas (`AE`), Contabilidad y Auditoría (`CA`), Economía (`EC`) |
| `FCS` | Facultad de Ciencias de la Salud | Medicina Humana (`MH`), Enfermería (`EN`), Obstetricia (`OB`), Farmacia y Bioquímica (`FB`) |
| `FCB` | Facultad de Ciencias Biológicas | Biología (`BI`) |
| `FCA` | Facultad de Ciencias Agrarias | Agronomía (`AG`), Ingeniería Forestal (`IF`), Medicina Veterinaria (`MV`), Ingeniería Agrícola (`IA`) |
| `FIQM` | Facultad de Ingeniería Química y Metalurgia | Ingeniería Química (`IQ`), Ingeniería en Industrias Alimentarias (`IIA`), Ingeniería Agroindustrial (`IAG`) |
| `FCE` | Facultad de Ciencias de la Educación | Educación Inicial (`EI`), Educación Primaria (`EP`), Educación Secundaria (`ES`), Educación Física (`EF`) |
| `FDCP` | Facultad de Derecho y Ciencias Políticas | Derecho (`DE`) |
| `FCSOC` | Facultad de Ciencias Sociales | Antropología Social (`AS`), Arqueología e Historia (`AH`), Ciencias de la Comunicación (`CC`), Trabajo Social (`TS`) |

> [!NOTE]
> El catálogo en base de datos (`faculties` y `schools`) es extensible mediante semillas y administración institucional para cubrir el 100% de las escuelas profesionales activas de la UNSCH sin cambios de código.

---

## 5. Actores y Roles del Sistema

El sistema define **tres roles autenticados** estrictamente segregados mediante RBAC (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`), más un nivel de **acceso público sin fricción** para reducir barreras de entrada:

| Actor / Rol | Dispositivo Principal | Propósito Principal | Qué PUEDE hacer | Qué TIENE PROHIBIDO |
|---|---|---|---|---|
| **Visitante Público** *(Sin sesión)* | Smartphone (PWA / Web móvil) | Orientación inmediata sin barrera de registro | Consultar la Guía Visual paso a paso con imágenes de Bienestar UNSCH, ver horario/estado de atención del día, acceder a líneas de emergencia y usar respiración guiada rápida sin guardar datos. | Realizar tamizaje completo con IA, guardar evolución o emitir Pase QR. |
| **Estudiante (`STUDENT`)** | Smartphone Android/iOS (PWA instalable) y Laptop | Autoconocimiento preventivo, autorregulación y puente a consulta presencial | Registrar escuela/ciclo y consentimiento; realizar Tamizaje Híbrido de 5 dimensiones; recibir Mapa de Bienestar + análisis contextual IA; usar las 4 micro-herramientas interactivas; registrar *Check-in* diario de 30 s; generar y revocar su Pase Discreto (`QR` + código de 6 caracteres). | Ver datos de otros estudiantes, estadísticas institucionales o vistas de personal. |
| **Psicólogo (`PSYCHOLOGIST`)** | PC de consultorio / Tablet / Smartphone | Entrar en contexto clínico en **10 segundos** durante la recepción presencial | Iniciar sesión segura; escanear el código QR del estudiante con cámara o digitar el **código corto de 6 caracteres**; visualizar la Síntesis Preclínica Orientativa (puntajes en 5 dimensiones, estresores clave, evolución reciente y alerta de ítems críticos) y marcar el pase como `"ATTENDED"`. | Navegar libremente por listados de estudiantes que no le hayan presentado activamente su pase, o gestionar infraestructura. |
| **Administrador (`ADMIN`)** | Laptop / PC de escritorio | Vigilancia epidemiológica anónima, mantenimiento de guía y observabilidad técnica | Visualizar el **Mapa de Calor anónimo por Facultades y Escuelas UNSCH** (con supresión automática si $n < 10$) y exportar agregados CSV; actualizar pasos, horarios e imágenes de la Guía Visual en Cloudflare R2/CDN; administrar cuentas institucionales y monitorear colas BullMQ, caché Redis y respaldos 3-2-1. | **Bloqueo total (`403`):** leer respuestas individuales, textos libres, puntajes personales, check-ins o pases QR (`ClinicalPrivacyGuard`). |

---

## 6. Recorrido Integral de Extremo a Extremo (5 Etapas)

```mermaid
flowchart LR
    subgraph E1["1. Acceso sin Fricción (CDN/Cache)"]
        G1["Guía Visual Bienestar UNSCH\n(Imágenes R2 + Estado del día)"]
        G2["Calma Rápida Pública\n(Respiración inmediata)"]
    end

    subgraph E2["2. Tamizaje Híbrido (2 Velocidades)"]
        T1["Evaluación 5 Dimensiones\n+ Estresores Universitarios"]
        T2["Plano Síncrono (<100 ms)\nScore Exacto + Cortafuegos Crisis"]
        T3["Plano Asíncrono (BullMQ + IA)\nAnálisis Contextual + RAG -> SSE"]
    end

    subgraph E3["3. Acompañamiento Activo"]
        M1["4 Micro-Herramientas:\nRespiración, Grounding 5-4-3-2-1,\nReestructurador IA, Desbloqueador"]
        M2["Check-in Diario (30 s)\n+ Gráfica de Evolución"]
    end

    subgraph E4["4. Puente Presencial UNSCH"]
        P1["Pase Discreto AES-256-GCM\n(QR Opaco + Código 6 chars)"]
        P2["Vista Ligera Psicólogo\n(Lectura en 10 s + Marcar Atendido)"]
    end

    subgraph E5["5. Inteligencia Institucional"]
        A1["Mapa de Calor por Facultad/Escuela\n(k-anonimato >= 10 + Redis Cache)"]
        A2["Monitor Técnico:\nColas, Caché CDN y Backups R2"]
    end

    E1 --> E2
    T1 --> T2
    T1 -. "Job encolado" .-> T3
    T2 --> E3
    T3 --> E3
    E3 --> E4
    T2 -. "Agregación anónima" .-> E5
```

### Detalle del valor aportado según nivel de riesgo detectado

1. **Riesgo Mínimo / Preventivo (`MINIMAL`):** Retroalimentación validante de hábitos protectores, acceso al *Check-in* diario de 30 segundos y cápsulas psicoeducativas de higiene del sueño y organización académica.
2. **Riesgo Leve (`MILD`):** Activación personalizada del **Centro de Acompañamiento Interactivo** según la dimensión predominante (por ejemplo: *Desbloqueador de carga académica* si predomina Burnout, *Respiración 4-7-8* e higiene del sueño si predomina insomnio, o *Reestructurador cognitivo en 3 pasos con IA* ante pensamientos catastróficos por exámenes), seguimiento de tendencia semanal y orientación preventiva sobre Bienestar UNSCH.
3. **Riesgo Moderado a Alto (`MODERATE` / `HIGH`):** Además de las herramientas de contención inmediata, el sistema prioriza la **Guía Visual Ilustrada Paso a Paso para acudir a Bienestar Universitario UNSCH** y habilita con un toque la generación del **Pase Discreto de Contexto (`QR` + código de 6 caracteres)** para que el estudiante no tenga que repetir toda su historia desde cero frente al psicólogo.
4. **Riesgo Agudo / Crisis (`CRISIS`):** Intercepción determinista inmediata. Se suspenden flujos secundarios y el estudiante recibe una interfaz limpia y de alto contraste con acceso telefónico directo (`tel:113` opción 5 MINSA 24/7, `tel:106` SAMU, contacto directo de Bienestar UNSCH), instrucciones concretas de compañía segura y botón rápido de respiración de emergencia.

---

## 7. Límites del Alcance (*In-Scope* vs. *Out-of-Scope*)

### 7.1 Incluido en el Alcance (`In-Scope`)
- Aplicación **Web Responsive *Mobile-First* instalable como PWA** (funciona como app nativa en celulares Android/iOS de estudiantes y como consola de escritorio en PCs de Psicólogos y Administradores).
- Guía visual paso a paso con fotografías/ilustraciones optimizadas alojadas en **Cloudflare R2 + CDN** explicando cómo gestionar atención presencial en Bienestar Universitario UNSCH, junto con horarios y aviso operativo del día.
- Motor psicométrico determinista en **5 dimensiones** + cortafuegos incondicional de crisis aguda.
- Arquitectura **Compound AI** sobre **Cloudflare AI Gateway** con `ModelRouter` de dos niveles (*High-Reasoning Tier* para análisis clínico-contextual profundo y *Fast Tier* para interacción breve) + búsqueda semántica `RAG` sobre `PostgreSQL 16 + pgvector`.
- Cuatro micro-intervenciones interactivas y *Check-in* diario de 30 segundos con análisis de tendencias.
- Pase Discreto cifrado (`AES-256-GCM`) con código QR y código alfanumérico corto de 6 caracteres + Vista única ultraligera del Psicólogo.
- Mapa de Calor institucional k-anónimo ($k \ge 10$) por Facultades y Escuelas UNSCH + exportación CSV segura + consola de observabilidad de caché, colas asíncronas y respaldos cifrados 3-2-1 en R2.

### 7.2 Excluido Deliberadamente (`Out-of-Scope`)
> [!IMPORTANT]
> Las siguientes exclusiones son decisiones conscientes de diseño para mantener foco arquitectónico, viabilidad institucional real en la UNSCH y cumplimiento ético-legal:

- **NO gestiona ni agenda citas médicas/psicológicas:** El sistema no administra calendarios de psicólogos, cupos horarios ni reprogramaciones. La UNSCH maneja su admisión presencial en Bienestar Universitario; MenteClara enseña visualmente los pasos exactos para acudir y entrega el Pase Contextual para agilizar la entrevista.
- **NO es una Historia Clínica Electrónica (HCE / EHR):** El psicólogo no redacta evoluciones clínicas extensas, diagnósticos CIE-11 ni recetas dentro del sistema; su vista se limita a leer el contexto previo autorizado por el estudiante en 10 segundos y marcar `"ATTENDED"`.
- **NO emite diagnósticos psiquiátricos ni recomienda medicación:** Toda salida está gobernada por esquemas estrictos y filtros éticos que prohíben etiquetar trastornos clínicos o sugerir fármacos.
- **NO expone un chat abierto infinito sin supervisión en situaciones de crisis:** Toda interacción con IA es estructurada, acotada por esquema (`Zod`) y subordinada al cortafuegos determinista de seguridad.

---

## 8. Reglas de Negocio, Ética y Seguridad Clínica Innegociables (`RN`)

| ID | Regla Rectora | Implicación Directa en Arquitectura y Código |
|---|---|---|
| `RN-01` | **Cero Gestión de Citas** | No existen tablas `appointments` ni slots de agenda; la derivación presencial opera vía `wellness_guide_steps` (CDN) + `service_status` + `context_passes`. |
| `RN-02` | **Orientación Preclínica, Nunca Diagnóstico Cerrado** | Los contratos de respuesta y el validador post-IA bloquean términos diagnósticos afirmativos (*"sufres de depresión mayor"*) y cualquier mención posológica/farmacológica. |
| `RN-03` | **Determinismo Total en Puntajes y Crisis** | Los puntajes de las 5 dimensiones y la bandera `CRISIS` se calculan en funciones puras TypeScript auditables al 100%, jamás delegadas a un LLM. |
| `RN-04` | **Cortafuegos Incondicional de Crisis Aguda** | Ante `PHQ9_Q9 >= 1`, bandera directa de autolesión o patrón léxico crítico, el backend marca `CRISIS_LOCKED` en `< 100 ms` y prioriza canales oficiales (`113` op. 5 MINSA / Bienestar UNSCH). |
| `RN-05` | **Aislamiento Clínico Absoluto frente al `ADMIN`** | El guardián `ClinicalPrivacyGuard` rechaza con `403 FORBIDDEN` cualquier acceso de `ADMIN` a evaluaciones, respuestas, check-ins o pases individuales y audita el evento. |
| `RN-06` | **Privacidad Estadística $k \ge 10$** | Todo agregado por Facultad o Escuela Profesional con menos de `10` estudiantes únicos evaluados oculta desgloses de severidad (`suppressed: true`) tanto en JSON como en CSV. |
| `RN-07` | **Soberanía del Estudiante sobre su Pase** | El Pase Contextual se cifra con `AES-256-GCM`, expira como máximo en `7` días, nunca expone datos clínicos en la URL/QR y puede revocarse instantáneamente por el estudiante. |
| `RN-08` | **Portabilidad Multinube y Costo Operativo `$0`/mes** | El dominio se comunica únicamente con puertos (`CachePort`, `QueuePort`, `StoragePort`, `AiRouterPort`, `CryptoPort`), permitiendo operar gratis hoy y migrar a AWS, Azure o VPS UNSCH vía `.env`. |

---

## 9. Criterios de Éxito del Proyecto (Académicos y Operativos)

1. **Rigor en Arquitectura de Software:** Demostración funcional en vivo frente al jurado docente de **caché distribuida en Redis**, **colas asíncronas con reintentos y DLQ en BullMQ**, **almacenamiento de objetos S3 + CDN en Cloudflare R2**, **respaldos automatizados cifrados 3-2-1**, **búsqueda vectorial `pgvector`** y **pasarela IA con enrutamiento de modelos (`Cloudflare AI Gateway`)**.
2. **Integración Real y Responsable de IA:** Combinación demostrable entre un modelo de **alto razonamiento** (*Gemini 2.5 Pro / Flash Thinking*) para síntesis contextual profunda y un motor determinista infalible para seguridad psicológica.
3. **Verificación Empírica 100% Real:** Todas las pruebas de integración se ejecutan contra instancias reales de PostgreSQL 16 (`pgvector`), Redis y adaptadores verificables, con trazabilidad 1:1 entre requisitos (`docs/02`), arquitectura (`docs/03`), datos (`docs/04`), API (`docs/05`) y tareas (`docs/06`).
