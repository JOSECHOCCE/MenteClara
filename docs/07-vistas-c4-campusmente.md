# CampusMente
## Vistas C4 de arquitectura

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Vistas C4 de arquitectura |
| **Código** | 07-C4-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Base de diagramas para presentación, implementación y validación arquitectónica |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Vistas de contexto, contenedores, componentes y despliegue en Mermaid |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 11329–11998; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento describe la arquitectura de CampusMente utilizando el modelo **C4**. El modelo C4 permite comunicar la arquitectura a distintos niveles de abstracción:

| Nivel | Vista | Pregunta que responde |
|---:|---|---|
| C1 | Contexto | ¿Qué es CampusMente, quién lo utiliza y con qué sistemas se relaciona? |
| C2 | Contenedores | ¿Qué aplicaciones, servicios y bases de datos componen la solución? |
| C3 | Componentes | ¿Cómo se organiza internamente el backend y sus módulos críticos? |
| C4 | Código | ¿Cómo se organizan clases/archivos dentro de cada componente? |
| Adicional | Despliegue | ¿Dónde se ejecutan los contenedores y cómo se conectan? |

Para la Fase 1 se documentan C1, C2, C3 y despliegue. La vista C4 a nivel de código se completará junto con la implementación real, pues debe reflejar clases, módulos y dependencias existentes, no una estructura ficticia.

> Todas las vistas están alineadas con la arquitectura aprobada: **Google Stitch → Next.js + TypeScript + Tailwind CSS → NestJS + TypeScript → PostgreSQL + Prisma + pgvector → Gemini mediante adaptador backend**.

---

# 2. Convenciones de los diagramas

## 2.1 Leyenda

| Símbolo / estilo | Significado |
|---|---|
| Rectángulo `Person` conceptual | Persona o actor humano. |
| Rectángulo de borde sólido | Aplicación, servicio, base de datos o componente. |
| Rectángulo punteado | Sistema externo, actor institucional o dependencia fuera de control de CampusMente. |
| Flecha continua | Comunicación o dependencia directa. |
| Flecha con etiqueta | Protocolo, tecnología o propósito de la relación. |
| Subgrafo | Límite de sistema, contenedor, módulo o entorno. |

## 2.2 Reglas de lectura

- Las flechas indican la dirección principal de la solicitud o dependencia.
- El frontend nunca se conecta directamente a PostgreSQL, pgvector ni Gemini.
- Gemini solo se invoca desde NestJS mediante el adaptador `GeminiOrientationAdapter`.
- La detección de crisis es interna y tiene prioridad sobre flujos LLM.
- El proceso presencial de atención de la UNSCH es externo; CampusMente lo orienta, pero no lo reemplaza ni automatiza.

---

# 3. C1 — Diagrama de contexto

## 3.1 Propósito de la vista

La vista de contexto muestra CampusMente como una sola caja y los actores/sistemas externos con los que se relaciona. Permite explicar claramente qué está dentro y qué está fuera del alcance del proyecto.

## 3.2 Diagrama C1

```mermaid
flowchart LR
    student["👨‍🎓 Estudiante UNSCH\nUsuario principal"]
    psychologist["👩‍⚕️ Psicólogo autorizado\nConsulta pases QR consentidos"]
    reviewer["🧑‍⚕️ Revisor clínico\nAprueba contenido, reglas y crisis"]
    admin["🛠️ Administrador\nGestiona roles, auditoría y métricas"]

    subgraph CM["🧠 CampusMente — Sistema web de detección temprana y orientación psicológica"]
        app["CampusMente\nEvaluación orientativa, crisis, simulador, ficha, QR, contenido y copiloto limitado"]
    end

    gemini["🤖 Gemini API\nServicio externo de LLM\nOrientación limitada"]
    email["✉️ Servicio de correo\nVerificación/recuperación"]
    presencial["🏥 Servicio presencial UNSCH\nEncargado → enfermería/triaje → psicología\nProceso manual externo"]
    emergency["🚨 Contactos y rutas de ayuda\nValidados institucionalmente"]

    student -->|"Usa desde navegador web"| app
    psychologist -->|"Consulta QR voluntario"| app
    reviewer -->|"Gestiona y aprueba contenido"| app
    admin -->|"Gestiona operación agregada"| app

    app -->|"Solicita orientación no sensible y restringida"| gemini
    app -->|"Envía correos técnicos permitidos"| email
    app -.->|"Explica y prepara para el flujo presencial; no agenda"| presencial
    app -.->|"Muestra ante crisis; no sustituye ayuda humana"| emergency
```

## 3.3 Relaciones de contexto

| Origen | Destino | Relación | Límite o restricción |
|---|---|---|---|
| Estudiante | CampusMente | Registro, evaluación, recursos, simulador, ficha, QR y copiloto | Cuenta registrada y consentimiento para funciones sensibles. |
| Psicólogo | CampusMente | Consulta de un QR que el estudiante muestra voluntariamente | Debe tener rol autorizado; solo ve campos seleccionados. |
| Revisor clínico | CampusMente | Revisión y aprobación de recursos, reglas y contenidos críticos | No sustituye la atención presencial. |
| Administrador | CampusMente | Roles, auditoría, incidentes y métricas agregadas | No puede ver evaluaciones individuales ni fichas privadas. |
| CampusMente | Gemini API | Generación de orientación limitada | No transmite datos reales sensibles en Free Tier. |
| CampusMente | Correo | Verificación y recuperación | No enviar resultados psicológicos por correo. |
| CampusMente | Servicio presencial UNSCH | Orienta el flujo, no integra citas ni turnos | Proceso manual externo obligatorio. |
| CampusMente | Rutas de emergencia | Muestra contactos validados en crisis | Requiere contenido institucional validado. |

---

# 4. C2 — Diagrama de contenedores

## 4.1 Propósito de la vista

La vista de contenedores explica las aplicaciones y almacenes de datos que conforman la solución. Un contenedor es una aplicación, servicio, base de datos o proceso desplegable; no equivale a Docker necesariamente.

## 4.2 Contenedores principales

| ID | Contenedor | Tecnología | Responsabilidad |
|---|---|---|---|
| C2-01 | Aplicación Web | Next.js + TypeScript + Tailwind CSS | Interfaces del estudiante, psicólogo, revisor y administrador. |
| C2-02 | API Backend | NestJS + TypeScript | Casos de uso, seguridad, dominio, reglas, QR, auditoría e integraciones. |
| C2-03 | Base de datos | PostgreSQL | Datos transaccionales, recursos, auditoría, métricas y vectores RAG. |
| Extensión de C2-03 | Índice vectorial | pgvector dentro de PostgreSQL | Parte del mismo contenedor de datos; no un contenedor C4 adicional. |
| C2-05 | Gemini API | Servicio externo | Generación de orientación limitada y controlada. |
| C2-06 | Proveedor de correo | Servicio externo | Verificación y recuperación de contraseña. |
| Herramienta de desarrollo | Stitch | Diseño externo | Se documenta fuera del diagrama de contenedores de ejecución. |

## 4.3 Diagrama C2

```mermaid
flowchart TB
    student["👨‍🎓 Estudiante"]
    psychologist["👩‍⚕️ Psicólogo"]
    reviewer["🧑‍⚕️ Revisor clínico"]
    admin["🛠️ Administrador"]

    subgraph System["CampusMente"]
        web["C2-01 Aplicación Web\nNext.js + TypeScript + Tailwind CSS\nUI responsive y accesible"]
        api["C2-02 API Backend\nNestJS + TypeScript\nMódulos, casos de uso, RBAC, crisis, QR, RAG"]
        db[("C2-03 PostgreSQL + pgvector\nDatos transaccionales e índice RAG")]

    end

    gemini["C2-05 Gemini API\nLLM externo"]
    email["C2-06 Proveedor correo\nSMTP/API"]


    student -->|"HTTPS"| web
    psychologist -->|"HTTPS"| web
    reviewer -->|"HTTPS"| web
    admin -->|"HTTPS"| web

    web -->|"HTTPS REST + cookies HttpOnly"| api
    api -->|"Prisma / SQL transaccional"| db
    api -->|"Búsqueda vectorial de contenido publicado y aprobado"| db
    api -->|"HTTPS mediante GeminiOrientationAdapter"| gemini
    api -->|"SMTP/API"| email

```

## 4.4 Responsabilidades y fronteras

### C2-01 — Aplicación Web

- Muestra UI adaptada al rol autenticado.
- Renderiza pantallas creadas a partir de prototipos Stitch, implementadas como componentes Next.js/Tailwind reutilizables.
- Realiza validación de experiencia de usuario, pero no es fuente de autorización ni de reglas críticas.
- No contiene secretos, clave de Gemini ni acceso directo a base de datos.
- Usa una API HTTPS y cookies seguras para sesión.

### C2-02 — API Backend

- Aplica autenticación, autorización RBAC, propiedad de recursos, validación y rate limits.
- Ejecuta casos de uso y reglas de dominio.
- Calcula puntajes de evaluación y crisis de manera local/determinista.
- Crea/consulta/revoca pases QR.
- Aísla Gemini, correo, QR y RAG mediante puertos/adaptadores.
- Expone endpoints REST versionables y auditables.

### C2-03 — PostgreSQL y su extensión pgvector

- PostgreSQL conserva datos relacionales, estados, auditoría, contenido y configuraciones.
- pgvector funciona dentro de PostgreSQL para almacenar/buscar embeddings de fragmentos de contenido aprobado.
- No se indexan textos personales de estudiantes en RAG durante Fase 1.

### C2-05 — Gemini API

- Solo recibe prompts permitidos, no sensibles, construidos por backend.
- Nunca es llamado por el navegador.
- Puede fallar o estar limitado sin comprometer evaluación, crisis, QR o recursos.

### Herramienta de desarrollo — Stitch

- Se utiliza antes y durante el desarrollo de la UI.
- No procesa datos de usuarios ni opera en producción.
- Sus resultados se transforman en sistema visual y componentes reales de Next.js.

---

# 5. C3 — Componentes del backend

## 5.1 Propósito de la vista

La vista C3 profundiza el contenedor **API Backend NestJS**. Expone módulos y componentes internos con responsabilidades claras, manteniendo la arquitectura hexagonal.

## 5.2 Componentes del backend

| ID | Componente | Capa | Responsabilidad |
|---|---|---|---|
| C3-01 | Controllers y DTOs | Presentación | Recibir HTTP, validar forma de entrada y devolver respuestas. |
| C3-02 | Guards y políticas de acceso | Presentación/seguridad | Autenticación, RBAC, propiedad de recurso y rate limit. |
| C3-03 | Casos de uso | Aplicación | Orquestar flujos de negocio y transacciones. |
| C3-04 | Dominio de evaluación/detección | Dominio | PHQ-9, GAD-7, puntajes, reglas y explicación orientativa. |
| C3-05 | Dominio de crisis | Dominio | Detectar riesgo, bloquear flujo ordinario y obtener protocolo publicado. |
| C3-06 | Dominio QR/ficha | Dominio | Selección, proyección, estados, expiración y revocación. |
| C3-07 | Dominio de contenido/simulador | Dominio | Recursos, versiones, revisión, publicación, etapas y escenarios. |
| C3-08 | Servicio de orientación LLM | Aplicación/dominio | Validar tarea, filtros, RAG, prompt y salida segura. |
| C3-09 | Puertos de salida | Dominio | Contratos para DB, RAG, Gemini, correo, token, QR, reloj y auditoría. |
| C3-10 | Adaptadores de infraestructura | Infraestructura | Implementar puertos con Prisma, pgvector, Gemini, SMTP/QR/Crypto. |
| C3-11 | Auditoría y métricas | Transversal | Eventos mínimos, trazabilidad y agregación. |

## 5.3 Diagrama C3 general

```mermaid
flowchart TB
    web["Aplicación Web Next.js"]

    subgraph API["C2-02 API Backend — NestJS"]
        controllers["C3-01 Controllers + DTOs\nREST endpoints"]
        guards["C3-02 Guards y políticas\nAuth · RBAC · Ownership · Rate limit"]
        usecases["C3-03 Casos de uso\nOrquestación de flujos"]

        subgraph Domain["Capa de dominio"]
            assessment["C3-04 Evaluación y detección\nPHQ-9 · GAD-7 · reglas"]
            crisis["C3-05 Crisis\nprioridad y rutas humanas"]
            qr["C3-06 Ficha y QR\nproyección · estados · TTL"]
            content["C3-07 Contenido y simulador\nrecursos · revisión · etapas"]
            llm["C3-08 Orientación LLM\nfiltros · RAG · prompt · salida"]
        end

        ports["C3-09 Puertos de salida\nRepositorios · RAG · LLM · QR · Email · Audit"]
        adapters["C3-10 Adaptadores infraestructura\nPrisma · pgvector · Gemini · SMTP · Crypto"]
        telemetry["C3-11 Auditoría y métricas\neventos mínimos"]
    end

    db[("PostgreSQL + pgvector")]
    gemini["Gemini API"]
    email["Proveedor correo"]

    web -->|"HTTPS REST"| controllers
    controllers --> guards
    guards --> usecases
    usecases --> assessment
    usecases --> crisis
    usecases --> qr
    usecases --> content
    usecases --> llm
    assessment --> crisis
    llm --> crisis
    llm --> content
    qr --> telemetry
    usecases --> ports
    ports --> adapters
    adapters --> db
    adapters --> gemini
    adapters --> email
    usecases --> telemetry
    telemetry --> db
```

## 5.4 Reglas de dependencia C3

- Los `Controllers` no contienen cálculos PHQ-9/GAD-7 ni reglas de crisis.
- Los casos de uso dependen de puertos, nunca de SDKs de Gemini o Prisma directamente.
- Los servicios de dominio no conocen HTTP, cookies, controladores ni SQL.
- El componente LLM debe llamar a Crisis antes de Gemini.
- El componente QR no entrega datos directamente a un token; crea una proyección autorizada persistente.
- Auditoría recibe eventos mínimos; no almacena conversaciones completas, respuestas crudas ni secretos.

---

# 6. C3 — Componentes del módulo de evaluación y crisis

## 6.1 Propósito de la vista

Este diagrama profundiza el flujo más crítico: evaluación estructurada, puntaje local y prioridad del protocolo de crisis.

## 6.2 Diagrama C3.1

```mermaid
flowchart LR
    client["Next.js\nFormulario de evaluación"]

    subgraph AssessmentModule["M02/M03/M04 — Evaluación, detección y crisis"]
        controller["AssessmentController\nPOST /assessments"]
        auth["Auth/RBAC/Consent Guard"]
        usecase["CompleteAssessmentUseCase"]
        validator["AnswerValidator"]
        phq["PHQ9ScoringService"]
        gad["GAD7ScoringService"]
        crisisPolicy["CrisisPolicy\nPrioridad máxima"]
        rules["OrientationRulesService"]
        resultMapper["ResultExplanationFactory"]
        assessmentPort["AssessmentRepositoryPort"]
        rulePort["RuleRepositoryPort"]
        crisisPort["CrisisProtocolPort"]
        auditPort["AuditPort"]
    end

    db[("PostgreSQL")]
    noLlm["🚫 Gemini no participa\nen cálculo ni crisis"]

    client --> controller
    controller --> auth
    auth --> usecase
    usecase --> validator
    validator --> phq
    validator --> gad
    phq --> crisisPolicy
    gad --> crisisPolicy
    crisisPolicy -->|"Sin crisis"| rules
    crisisPolicy -->|"Crisis"| crisisPort
    crisisPolicy -->|"Crisis"| auditPort
    rules --> resultMapper
    rules --> assessmentPort
    usecase --> rulePort
    assessmentPort --> db
    rulePort --> db
    crisisPort --> db
    auditPort --> db
    crisisPolicy -.-> noLlm
```

## 6.3 Secuencia C3.1

```mermaid
sequenceDiagram
    participant U as Estudiante
    participant W as Next.js
    participant A as AssessmentController
    participant C as CompleteAssessmentUseCase
    participant P as PHQ/GAD Services
    participant K as CrisisPolicy
    participant R as OrientationRules
    participant DB as PostgreSQL

    U->>W: Completa cuestionarios y confirma
    W->>A: POST /assessments (HTTPS)
    A->>C: DTO validado + usuario autenticado
    C->>P: Calcular puntajes localmente
    P-->>C: Puntajes PHQ-9/GAD-7
    C->>K: Evaluar reglas críticas
    alt Señal crítica
        K->>DB: Obtener protocolo/contactos + registrar evento mínimo
        K-->>A: Respuesta de crisis prioritaria
        A-->>W: Pantalla de crisis (sin Gemini)
    else Sin señal crítica
        C->>R: Clasificar resultado orientativo
        R->>DB: Guardar evaluación, resultado y versión de regla
        R-->>A: Resultado no diagnóstico
        A-->>W: Resultado + recursos + simulador
    end
```

---

# 7. C3 — Componentes del módulo LLM/RAG

## 7.1 Propósito de la vista

Este diagrama profundiza el copiloto de orientación. El objetivo es demostrar que Gemini es una dependencia limitada, aislada y protegida por políticas de entrada, crisis, recuperación, prompts y salida.

## 7.2 Diagrama C3.2

```mermaid
flowchart LR
    client["Next.js\nTarea guiada"]

    subgraph LlmModule["M05 — Copiloto LLM/RAG"]
        ctrl["OrientationController\nPOST /orientation/tasks/:id"]
        guard["Auth + Consent + RateLimit Guard"]
        uc["RequestOrientationUseCase"]
        input["InputSafetyPolicy\nTarea · longitud · PII\nPrompt injection · riesgo"]
        crisis["CrisisPolicy"]
        retrievalPort["KnowledgeRetrievalPort"]
        prompt["PromptPolicy\nVersionada/restrictiva"]
        llmPort["OrientationAssistantPort"]
        output["OutputSafetyPolicy\nBloqueo de diagnósticos\ny respuestas inseguras"]
        telemetry["LlmTelemetryPort\nMétricas mínimas"]
    end

    pg[("PostgreSQL + pgvector\nSolo contenido aprobado")]
    gemini["Gemini API\nAdaptador backend"]
    fallback["Fallback seguro\nRecursos + simulador + ficha manual"]

    client --> ctrl
    ctrl --> guard
    guard --> uc
    uc --> input
    input -->|"Riesgo"| crisis
    crisis --> fallback
    input -->|"Permitido"| retrievalPort
    retrievalPort --> pg
    retrievalPort --> prompt
    prompt --> llmPort
    llmPort --> gemini
    gemini --> output
    output --> telemetry
    output -->|"Salida segura"| client
    output -->|"Bloqueo/error"| fallback
    telemetry --> pg
```

## 7.3 Invariantes del componente LLM

| Invariante | Verificación esperada |
|---|---|
| Crisis antes de Gemini | Prueba que confirma cero llamadas a `GeminiOrientationAdapter` ante señal crítica. |
| Sin datos reales sensibles | Inspección de payloads y pruebas que bloqueen correo, nombre, QR, puntajes/textos reales. |
| RAG aprobado | Prueba que verifica que solo `Publicado + Aprobado + Vigente` se recupera. |
| Prompt aislado | Gemini no recibe instrucciones del usuario como políticas del sistema. |
| Salida filtrada | Mock de respuesta diagnóstica/prescriptiva debe bloquearse. |
| Fallback | Caída de Gemini devuelve alternativas no IA sin fallar flujo principal. |

---

# 8. C3 — Componentes del módulo QR y panel profesional

## 8.1 Propósito de la vista

Este diagrama profundiza el diferenciador de CampusMente: ficha privada, selección de campos, QR temporal y consulta profesional controlada.

## 8.2 Diagrama C3.3

```mermaid
flowchart LR
    student["Next.js Estudiante"]
    psychologist["Next.js Psicólogo"]

    subgraph QrModule["M07/M08 — Ficha, pase QR y panel profesional"]
        sheetCtrl["PreparationSheetController"]
        passCtrl["QrPassController"]
        consultCtrl["ProfessionalQrController"]
        create["CreateQrPassUseCase"]
        revoke["RevokeQrPassUseCase"]
        consult["ConsultQrPassUseCase"]
        selection["SharingSelectionPolicy\nCampos permitidos"]
        projection["ConsentProjectionFactory\nResumen exacto autorizado"]
        state["QrPassStateMachine\nActivo/Consultado/Revocado/Expirado"]
        token["TokenGeneratorPort\nCrypto aleatorio"]
        renderer["QrRendererPort"]
        passRepo["PassRepositoryPort"]
        authz["PsychologistRolePolicy"]
        audit["AuditPort"]
    end

    db[("PostgreSQL")]

    student --> sheetCtrl
    student --> passCtrl
    passCtrl --> create
    passCtrl --> revoke
    create --> selection
    selection --> projection
    projection --> state
    state --> token
    token --> passRepo
    passRepo --> db
    token --> renderer
    create --> audit
    revoke --> state
    revoke --> audit

    psychologist --> consultCtrl
    consultCtrl --> consult
    consult --> authz
    authz --> passRepo
    passRepo --> projection
    consult --> audit
    audit --> db
```

## 8.3 Secuencia C3.3: creación y consulta

```mermaid
sequenceDiagram
    participant E as Estudiante
    participant W as Next.js Estudiante
    participant API as NestJS API
    participant DB as PostgreSQL
    participant P as Psicólogo
    participant PW as Next.js Psicólogo

    E->>W: Selecciona campos y revisa vista previa
    W->>API: POST /qr-passes
    API->>API: Valida consentimiento, propiedad y selección
    API->>API: Crea proyección autorizada + token aleatorio + TTL
    API->>DB: Persiste pase, campos y auditoría
    API-->>W: QR con token opaco

    P->>PW: Escanea/ingresa QR presentado voluntariamente
    PW->>API: POST /professional/qr-passes/consult
    API->>API: Valida sesión, rol, token, TTL y estado
    API->>DB: Recupera solo proyección autorizada
    API->>DB: Registra consulta
    API-->>PW: Resumen orientativo autorizado
```

---

# 9. Vista de despliegue

## 9.1 Propósito de la vista

La vista de despliegue muestra una topología de referencia para desarrollo y demostración. La plataforma final puede cambiar, pero los límites de seguridad y comunicación se mantienen.

## 9.2 Diagrama de despliegue

```mermaid
flowchart TB
    browser["📱💻 Navegador del usuario\nChrome/Edge/Firefox/Safari moderno"]

    subgraph Hosting["Entorno de demostración / hosting"]
        webHost["Web Container\nNext.js\nHTTPS"]
        apiHost["API Container\nNestJS\nHTTPS REST"]
        dbHost[("PostgreSQL Container/Managed DB\nPrisma schema + pgvector")]
    end

    gemini["Gemini API\nExterno"]
    email["Servicio SMTP/API\nExterno"]
    ci["GitHub Actions\nCI: lint, test, build"]
    repo["GitHub Repository\nCódigo + docs, sin secretos"]
    stitch["Google Stitch\nPrototipos UI/UX\nNo runtime"]

    browser -->|"HTTPS"| webHost
    webHost -->|"HTTPS REST + cookies seguras"| apiHost
    apiHost -->|"Prisma / TLS"| dbHost
    apiHost -->|"HTTPS, API key en backend"| gemini
    apiHost -->|"SMTP/API"| email

    repo -->|"push/pull request"| ci
    ci -->|"lint + pruebas + build"| repo
    stitch -.->|"Diseño/tokens implementados"| repo
```

## 9.3 Entornos

| Entorno | Componentes | Datos permitidos | Regla |
|---|---|---|---|
| Desarrollo local | Next.js, NestJS, PostgreSQL/pgvector mediante Docker Compose | Solo sintéticos | Nunca claves reales en Git. |
| CI | Dependencias de prueba y DB efímera | Fixtures sintéticos | Ejecuta lint, unitarias, integración y build. |
| Demostración | Web, API y DB desplegadas | Cuentas y casos ficticios | No usar información real de estudiantes. |
| Producción futura | Requiere análisis institucional | Datos reales solo con autorización | Fuera del alcance actual. |

---

# 10. Matriz de responsabilidades por contenedor

| Capacidad | Next.js Web | NestJS API | PostgreSQL/pgvector | Gemini | Stitch |
|---|:---:|:---:|:---:|:---:|:---:|
| Diseño visual y UX | ✅ | ❌ | ❌ | ❌ | ✅ Prototipa |
| Autenticación visual | ✅ | ✅ Autoridad | ✅ Datos | ❌ | ❌ |
| RBAC/autorización | ❌ Solo oculta UI | ✅ | ✅ Apoya datos | ❌ | ❌ |
| PHQ-9/GAD-7 | ✅ Presenta | ✅ Calcula | ✅ Persiste | ❌ | ❌ |
| Crisis | ✅ Muestra | ✅ Decide por reglas | ✅ Protocolo | ❌ | ❌ |
| Recursos/simulador | ✅ Presenta | ✅ Expone | ✅ Persiste | ❌ | ✅ Diseña |
| QR | ✅ Muestra | ✅ Genera/valida | ✅ Persiste | ❌ | ✅ Diseña UI |
| Consulta psicólogo | ✅ Interfaz | ✅ Autoriza | ✅ Recupera proyección | ❌ | ✅ Diseña UI |
| RAG | ❌ | ✅ Orquesta | ✅ Almacena/busca | ✅ Genera texto | ❌ |
| Auditoría/métricas | ❌ | ✅ Registra/calcula | ✅ Persiste | ❌ | ❌ |

---

# 11. Correspondencia C4 con requisitos críticos

| Requisito/atributo | Vista C4 que lo evidencia | Componentes responsables |
|---|---|---|
| Cálculo local de puntajes | C3.1 | PHQ9ScoringService, GAD7ScoringService, OrientationRulesService |
| Crisis antes de IA | C3.1 y C3.2 | CrisisPolicy, InputSafetyPolicy, CrisisUseCase |
| Gemini aislado | C2 y C3.2 | OrientationAssistantPort, GeminiOrientationAdapter |
| RAG solo aprobado | C2 y C3.2 | KnowledgeRetrievalPort, Content module, pgvector |
| QR sin datos visibles | C3.3 | TokenGeneratorPort, ConsentProjectionFactory, QrRendererPort |
| Panel profesional seguro | C1, C2 y C3.3 | Auth/RBAC, PsychologistRolePolicy, ConsultQrPassUseCase |
| Admin sin datos individuales | C1, C2 y C3 | Administration module, métricas agregadas, RBAC |
| Diseño Stitch implementado correctamente | C2 y despliegue | Stitch, Next.js, `packages/ui` |
| Fallback sin Gemini | C2 y C3.2 | RequestOrientationUseCase, fallback a recursos/simulador/ficha |

---

# 12. Cómo usar los diagramas en la exposición

## C1 — Contexto

> “CampusMente se ubica antes de la atención presencial. El estudiante usa la plataforma para detectar señales, prepararse y compartir voluntariamente un resumen. No reemplazamos el registro manual, enfermería ni la atención del psicólogo.”

## C2 — Contenedores

> “La interfaz es Next.js; el backend NestJS concentra reglas, permisos y seguridad; PostgreSQL persiste los datos; pgvector permite RAG sobre contenido aprobado; Gemini es externo y está aislado. Stitch solo participa en el diseño, no en producción.”

## C3 — Evaluación y crisis

> “Los cuestionarios se calculan en el backend mediante reglas deterministas. Si hay una señal crítica, la ruta de crisis tiene prioridad y Gemini no es llamado.”

## C3 — QR

> “El QR no lleva resultados ni nombres. Lleva un token temporal. El psicólogo autenticado consulta únicamente la proyección que el estudiante aprobó.”

## Despliegue

> “El sistema se puede levantar de manera reproducible con Docker, usar CI para pruebas y desplegarse en un entorno de demostración sin datos reales.”

---

# 13. Limitaciones de las vistas actuales

- Los nombres de clases, paquetes y endpoints serán refinados durante implementación.
- La plataforma de hosting exacta permanece pendiente.
- Los contactos, mensajes y reglas de crisis requieren validación institucional.
- Política QR aceptada en ADR-016/017: siete días y consultas restringidas al primer psicólogo vinculado.
- C4 a nivel código se construirá cuando la estructura real de NestJS/Next.js exista.
- Los tokens visuales se consolidarán después de los prototipos Stitch.

---

# 14. Criterios de aceptación del documento

Este documento se considera aprobado si:

- [ ] C1 diferencia claramente CampusMente de Gemini, Stitch y el servicio presencial manual UNSCH.
- [ ] C2 representa Next.js, NestJS, PostgreSQL, Prisma, pgvector, Gemini y correo.
- [ ] C3 demuestra separación de controllers, casos de uso, dominio, puertos y adaptadores.
- [ ] C3 evidencia que crisis es anterior e independiente del LLM.
- [ ] C3 representa QR mediante token, proyección autorizada, expiración, RBAC y auditoría.
- [ ] La vista de despliegue define ambientes sin datos reales para demostración.
- [ ] Los diagramas pueden renderizarse en un visor compatible con Mermaid.

---

# 15. Siguiente documento

El siguiente entregable será:

> **08-adr-campusmente.md**

Documentará las decisiones arquitectónicas principales en formato ADR: estilo monolito modular/hexagonal, stack TypeScript, PostgreSQL/Prisma, seguridad QR, Gemini aislado, RAG aprobado, crisis independiente, estrategia visual Stitch y desarrollo vertical contract-first.


---

# Interpretación de las vistas

En C2, contenedor significa aplicación o almacén de datos, no proceso de Docker ni extensión de PostgreSQL. Stitch pertenece al proceso de diseño; pgvector pertenece a la base PostgreSQL. Las flechas de llamadas en C3 no autorizan dependencias inversas de código ni importaciones de infraestructura en el dominio. La interacción navegador/API y las URL internas se rigen por la sección de frontera HTTP del documento 06.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|


Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
