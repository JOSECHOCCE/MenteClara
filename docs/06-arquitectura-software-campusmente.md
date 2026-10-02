# CampusMente
## Arquitectura de software

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Arquitectura de software |
| **Código** | 06-ARC-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Arquitectura base y stack tecnológico cerrado para Fase 1 |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Arquitectura base: monolito modular, arquitectura hexagonal, módulos de dominio y adaptadores externos |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |
| 1.1 | 2026-09-30 | Jose Yaranga | Stack tecnológico cerrado: Stitch, Next.js, NestJS, TypeScript, Tailwind, PostgreSQL, Prisma, Gemini y pgvector; estrategia de desarrollo vertical |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 10343–11328; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento define la arquitectura de software de **CampusMente**, sistema web de detección temprana y orientación psicológica universitaria para estudiantes de la Universidad Nacional de San Cristóbal de Huamanga (UNSCH).

La arquitectura se deriva de los documentos de visión, requisitos funcionales, requisitos no funcionales, casos de uso e historias de usuario. Describe cómo se organizarán los módulos, capas, componentes, datos, integraciones, flujos de seguridad y decisiones técnicas necesarias para construir una Fase 1 funcional, demostrable y responsable.

> **Límite del sistema:** CampusMente identifica señales orientativas y facilita la preparación para atención presencial. No diagnostica, no reemplaza al psicólogo, no agenda citas y no modifica el flujo manual institucional: encargado de registro → enfermería/triaje → psicología.

---

# 2. Resumen de decisiones arquitectónicas

| Área | Decisión aprobada |
|---|---|
| Estilo arquitectónico | Monolito modular con arquitectura hexagonal (Ports and Adapters) y principios de Clean Architecture |
| Lenguaje | TypeScript en frontend y backend |
| Diseño UI/UX | Google Stitch para prototipos profesionales y sistema visual; implementación revisada en componentes reales |
| Frontend | Next.js + TypeScript + Tailwind CSS |
| Backend | NestJS + TypeScript |
| Base de datos | PostgreSQL |
| ORM y migraciones | Prisma ORM |
| LLM | Gemini API, invocada exclusivamente desde backend a través de un adaptador |
| RAG | PostgreSQL + pgvector, solo con contenido aprobado/publicado |
| Autenticación | Sesiones con cookies HttpOnly, Secure y SameSite; RBAC en backend |
| QR | Token opaco, aleatorio, temporal, revocable y sin datos sensibles en texto plano |
| Pruebas | Jest, Supertest y Playwright |
| Infraestructura local | Docker y Docker Compose |
| CI | GitHub Actions |
| Estrategia de construcción | Diseño Stitch + contract-first + desarrollo vertical por flujo |

---

# 3. Drivers arquitectónicos

## 3.1 Drivers funcionales

| Driver | Implicación arquitectónica |
|---|---|
| Evaluación PHQ-9/GAD-7 | Motor de cálculo local, determinista, probado y separado de Gemini. |
| Señales críticas | Módulo de crisis independiente, ejecutado antes de resultados ordinarios o LLM. |
| Simulador de primera visita | Módulo de contenido versionado con recorrido institucional y escenarios. |
| QR voluntario | Proyección selectiva, token seguro, expiración, revocación, roles y auditoría. |
| Panel de psicólogo | Autorización de servidor, consulta limitada a resumen consentido. |
| Biblioteca y RAG | Recursos con estados, fuentes, versiones, aprobación y publicación. |
| Copiloto Gemini | Puerto aislado, filtro de entrada/salida, fallback, no acceso a datos sensibles reales. |
| Administración y métricas | Auditoría estructurada y datos agregados, sin exposición de evaluaciones individuales. |

## 3.2 Drivers de calidad

| Prioridad | Atributo | Consecuencia en diseño |
|---:|---|---|
| 1 | Seguridad y privacidad | RBAC, cookies seguras, autorización servidor, minimización, secretos externos y QR opaco. |
| 2 | Confiabilidad | Servicios puros para puntajes/crisis, pruebas y transacciones. |
| 3 | Usabilidad y accesibilidad | Diseño mobile-first, UI clara, componentes accesibles y lenguaje no estigmatizante. |
| 4 | Disponibilidad | Crisis, evaluación, recursos, simulador y QR funcionan sin Gemini. |
| 5 | Modificabilidad | Módulos, puertos/adaptadores, contenido y reglas versionadas. |
| 6 | Auditabilidad y explicabilidad | Eventos mínimos, versiones de reglas/fuentes y vista previa QR. |
| 7 | Rendimiento | Cálculo local, índices PostgreSQL y endpoints centrados en tareas. |

---

# 4. Estilo arquitectónico

## 4.1 Monolito modular

CampusMente será una sola solución desplegable durante Fase 1, pero organizada en módulos de negocio independientes. No se utilizarán microservicios inicialmente porque aumentarían la complejidad de despliegue, seguridad, observabilidad, comunicación y pruebas para un proyecto individual.

```text
CampusMente
├── Aplicación frontend web (Next.js)
├── API backend modular (NestJS)
└── Base de datos relacional (PostgreSQL)
```

El monolito modular permite mostrar una arquitectura profesional sin crear dependencias operativas injustificadas.

## 4.2 Arquitectura hexagonal

Cada módulo de negocio separará:

```text
Presentación / adaptadores de entrada
        ↓
Capa de aplicación / casos de uso
        ↓
Capa de dominio / reglas y entidades
        ↓
Puertos de salida
        ↓
Infraestructura / adaptadores externos
```

Esto evita que las reglas de evaluación, crisis, QR y consentimiento dependan directamente de Prisma, HTTP, Gemini, librerías QR o frameworks.

## 4.3 Decisiones descartadas

| Alternativa | Motivo de descarte para Fase 1 |
|---|---|
| Microservicios | Complejidad excesiva para proyecto individual; no existe una necesidad de escalamiento independiente demostrada. |
| Backend dentro de Next.js exclusivamente | Menor claridad modular para demostrar arquitectura, guards, casos de uso y adaptadores complejos. |
| Frontend sin backend propio | No soporta de forma segura RBAC, QR, reglas, auditoría ni protección de Gemini. |
| Lógica clínica en Gemini | No es determinista ni adecuada para decisión de crisis o cálculo de instrumentos. |
| QR con datos codificados | Expondría información sensible si el código se captura o comparte. |

---

# 5. Principios arquitectónicos

| ID | Principio | Aplicación |
|---|---|---|
| PA-01 | Dominio primero | Puntajes, reglas, estados QR y crisis no dependen de UI, Prisma ni Gemini. |
| PA-02 | Seguridad por defecto | Denegar por defecto, verificar permisos en backend y aplicar mínimo privilegio. |
| PA-03 | Privacidad por diseño | Recoger solo datos necesarios y compartir solo campos seleccionados explícitamente. |
| PA-04 | Crisis antes que IA | La evaluación de crisis se ejecuta antes de cualquier llamada a Gemini. |
| PA-05 | IA acotada | Gemini solo orienta dentro de tareas permitidas; no diagnostica ni tiene herramientas privilegiadas. |
| PA-06 | Contenido aprobado | RAG solo recupera material publicado, vigente y revisado. |
| PA-07 | Fallar seguro | La caída de Gemini no bloquea evaluación, crisis, recursos, simulador, ficha ni QR. |
| PA-08 | Explicabilidad | Resultados muestran naturaleza orientativa; reglas, fuentes y versiones son trazables. |
| PA-09 | Auditoría mínima | Registrar lo necesario para seguridad sin almacenar textos sensibles completos. |
| PA-10 | UI como parte de calidad | Prototipos Stitch se traducen a componentes accesibles y responsivos, no se copian sin revisión. |

---

# 6. Vista lógica general

```text
┌────────────────────────── PRESENTACIÓN ──────────────────────────┐
│ Next.js + TypeScript + Tailwind CSS                               │
│                                                                   │
│ Estudiante │ Psicólogo │ Revisor clínico │ Administrador          │
│ Responsive │ Accesible │ Sistema visual CampusMente               │
└──────────────────────────────────────────────────────────────────┘
                                  │ HTTPS
                                  ▼
┌──────────────────── ADAPTADORES DE ENTRADA ──────────────────────┐
│ NestJS Controllers / DTO validation / Guards / Interceptors       │
│ Auth │ RBAC │ Rate Limit │ Auditoría │ Validación                  │
└──────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌──────────────────────── CAPA DE APLICACIÓN ──────────────────────┐
│ Casos de uso: Registro, Consentimiento, Evaluación, Crisis,      │
│ Simulador, Ficha, QR, Consulta profesional, Contenido, LLM, Admin│
└──────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌────────────────────────── CAPA DE DOMINIO ───────────────────────┐
│ Entidades │ Value Objects │ Políticas │ Servicios puros │ Puertos │
│ PHQ-9 │ GAD-7 │ Reglas │ Crisis │ Pase QR │ Consentimiento        │
└──────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌──────────────────── ADAPTADORES DE SALIDA ───────────────────────┐
│ Prisma/PostgreSQL │ Gemini API │ pgvector RAG │ QR generator      │
│ Email provider │ Audit logs │ Metrics │ Crypto tokens │ Clock     │
└──────────────────────────────────────────────────────────────────┘
```

---

# 7. Módulos de negocio

| Código | Módulo | Responsabilidad | Restricción crítica |
|---|---|---|---|
| M01 | Identidad y consentimiento | Usuarios, roles, sesiones, consentimiento y perfil. | Solo cuentas registradas; permisos en backend. |
| M02 | Evaluación estructurada | Cuestionarios, respuestas, validación y borradores. | Respuestas no se envían a Gemini. |
| M03 | Detección y resultados | Puntajes, reglas, clasificación y explicación orientativa. | No diagnostica; cálculo local determinista. |
| M04 | Crisis | Señales críticas, mensajes, contactos y evento mínimo. | Tiene prioridad; no depende de Gemini. |
| M05 | Copiloto LLM/RAG | Tareas guiadas, filtros, RAG, prompts y fallback. | Sin datos sensibles reales en Gemini Free Tier. |
| M06 | Simulador y checklist | Recorrido institucional, escenarios y preparación. | No agenda ni modifica flujo presencial. |
| M07 | Ficha y QR | Ficha privada, selección, token, expiración y revocación. | QR no contiene datos sensibles. |
| M08 | Panel profesional | Consulta de pase QR por psicólogo autorizado. | Solo muestra proyección aprobada. |
| M09 | Contenido validado | Recursos, fuentes, versión, revisión, publicación y RAG. | Borradores/archivados no llegan a RAG. |
| M10 | Administración y analítica | Roles, auditoría, incidentes, configuración y métricas. | Admin no clínico no ve datos individuales. |

## 7.1 Dependencias permitidas

Las flechas representan llamadas desde consumidores hacia contratos; no acceso libre a las tablas de otro módulo. Identidad provee contratos de autorización, contenido provee lectura de versiones publicadas y auditoría ofrece un puerto transversal. Los proveedores no importan a sus consumidores.

| Consumidor | Contratos utilizados |
|---|---|
| M02 Evaluación | M01 autorización; M03 cálculo y orientación. |
| M03 Detección | M04 política crítica; M09 plantillas publicadas. |
| M04 Crisis | M09 protocolo y contactos publicados. |
| M05 Copiloto | M01 autorización; M04 política crítica; M09 recuperación aprobada. Devuelve un borrador general, no escribe en M07. |
| M06 Simulador | M01 autorización; M09 etapas y escenarios publicados. |
| M07 Ficha/QR | M01 autorización; lectura permitida del resultado propio M03; puerto transversal de auditoría. |
| M08 Panel profesional | M01 autorización; caso de uso de consulta M07. |
| M10 Administración | Contratos administrativos M01 y M09; proyecciones agregadas y auditoría minimizada. |

La UI permite copiar un borrador M05 a M07 tras confirmación del estudiante. M09 no depende de M04, M05 o M06. El dominio no importa NestJS, Prisma ni adaptadores; la composición inyecta implementaciones de los puertos.

## 7.2 Dependencias prohibidas

- M03 no depende de M05 ni de Gemini.
- M04 no depende de M05 ni de Gemini.
- M05 no cambia puntajes, resultados, estados de crisis ni QR de forma automática.
- M08 no consulta respuestas crudas de cuestionarios, chats completos ni historia clínica.
- M10 no accede al detalle individual de evaluación, ficha o conversación de estudiantes.

---

# 8. Organización del repositorio

Se utilizará un monorepo para mantener aplicaciones, paquetes compartidos, esquema de base de datos y documentación centralizados.

```text
campusmente/
├── apps/
│   ├── web/                              # Next.js + TypeScript + Tailwind
│   │   ├── app/                          # Rutas y layouts
│   │   ├── components/                   # Componentes específicos de interfaz
│   │   ├── features/                     # Flujos por módulo/actor
│   │   ├── lib/                          # Cliente API, helpers, validaciones UI
│   │   └── styles/
│   └── api/                              # NestJS + TypeScript
│       └── src/
│           ├── modules/
│           │   ├── identity/
│           │   ├── consent/
│           │   ├── assessment/
│           │   ├── detection/
│           │   ├── crisis/
│           │   ├── orientation-llm/
│           │   ├── simulator/
│           │   ├── qr-pass/
│           │   ├── professional-panel/
│           │   ├── content/
│           │   └── administration/
│           ├── shared/
│           │   ├── auth/
│           │   ├── database/
│           │   ├── audit/
│           │   ├── security/
│           │   ├── config/
│           │   └── contracts/
│           └── main.ts
├── packages/
│   ├── contracts/                        # Tipos/contratos compartidos permitidos
│   ├── ui/                               # Biblioteca de componentes CampusMente
│   └── config/                           # Configuraciones compartidas
├── prisma/                               # Prisma schema, migraciones y seed sintético
├── docs/                                 # Documentación profesional Markdown
├── docker-compose.yml
├── .env.example
└── README.md
```

Los tipos compartidos facilitan contratos, pero las reglas de negocio y la autorización final permanecen únicamente en el backend.

---

# 9. Arquitectura hexagonal en módulos críticos

## 9.1 Evaluación, detección y crisis

```text
REST Controller: POST /assessments
        │
        ▼
CompleteAssessmentUseCase
        │
        ├── ValidateAssessmentAnswers
        ├── CalculatePHQ9Score
        ├── CalculateGAD7Score
        ├── CrisisPolicy.evaluate()         ← prioridad
        ├── OrientationRules.classify()     ← solo si no hay crisis
        ├── AssessmentRepositoryPort
        ├── RuleRepositoryPort
        └── AuditPort
        │
        ▼
Prisma/PostgreSQL adapters
```

**Invariantes:**

- Los puntajes se calculan localmente en backend.
- Una señal crítica evita resultados ordinarios y llamadas LLM.
- Cada resultado conserva versión de reglas/instrumentos.
- El servicio puede probarse con repositorios falsos y reloj falso.

## 9.2 Copiloto LLM/RAG

```text
REST Controller: POST /orientation/tasks/:taskId
        │
        ▼
RequestOrientationUseCase
        │
        ├── ValidateSessionAndConsent
        ├── InputSafetyPolicy
        │     ├── tarea permitida
        │     ├── longitud y formato
        │     ├── datos restringidos
        │     └── señales críticas → CrisisUseCase
        ├── KnowledgeRetrievalPort
        │     └── solo recursos publicados con aprobación registrada
        ├── PromptPolicy (versionada)
        ├── OrientationAssistantPort
        │     └── GeminiOrientationAdapter
        ├── OutputSafetyPolicy
        └── LlmTelemetryPort
        │
        ▼
Respuesta permitida o fallback seguro
```

**Invariantes:**

- Gemini no recibe nombres, correos, tokens QR, resultados reales, respuestas reales de PHQ-9/GAD-7, textos libres personales reales ni eventos de crisis.
- Gemini no tiene acceso a PostgreSQL, Prisma, archivos, claves, panel admin ni herramientas externas privilegiadas.
- La falla de Gemini activa recursos, simulador o ficha manual; no bloquea la aplicación.

## 9.3 Pase QR y panel de psicólogo

```text
ESTUDIANTE                                      PSICÓLOGO
CreateQrPassUseCase                         ConsultQrPassUseCase
        │                                           │
        ├── valida propietario/consentimiento       ├── valida sesión y rol
        ├── valida campos seleccionados             ├── valida token/TTL/estado
        ├── crea proyección autorizada              ├── recupera proyección autorizada
        ├── genera token criptográfico              ├── registra consulta en auditoría
        ├── persiste estado + expiración            └── muestra resumen orientativo
        └── genera imagen QR
```

**Invariantes:**

- El QR incluye exclusivamente un token opaco y aleatorio.
- El psicólogo ve solo los campos confirmados en la vista previa por el estudiante.
- Un token inválido, revocado o vencido no revela datos ni confirma existencia.
- La creación, revocación y consulta se auditan sin registrar el resumen completo en logs.

---

# 10. Frontend: diseño profesional con Stitch

## 10.1 Rol de Stitch

**Google Stitch** será la herramienta oficial de prototipado visual de CampusMente. Se utilizará para generar alternativas de interfaz web, establecer una identidad visual propia, iterar flujos y diseñar pantallas de alta fidelidad. Stitch genera interfaces para web y ayuda a acelerar la ideación visual; sus exportaciones deben considerarse un punto de partida que requiere revisión e integración profesional. 

## 10.2 Objetivo visual

CampusMente debe verse **profesional, moderno, cálido y llamativo**, sin una apariencia genérica ni excesivamente clínica. La experiencia visual debe ayudar a que el estudiante perciba confianza, claridad, calma y control.

| Principio | Aplicación |
|---|---|
| Confianza | Jerarquía visual clara, privacidad visible, mensajes transparentes y navegación predecible. |
| Calma | Espacios amplios, baja saturación, transiciones sutiles, lectura sencilla y flujos paso a paso. |
| Profesionalismo | Sistema de diseño consistente, tipografía legible, componentes sobrios y datos bien organizados. |
| Originalidad | Composición editorial, gradientes sutiles, ilustraciones abstractas de rutas/nodos/campus y tarjetas no genéricas. |
| No estigma | Evitar imágenes dramáticas de sufrimiento, mensajes culpabilizadores y etiquetas negativas. |
| Acción | CTAs claros para evaluación, simulador, ficha, QR y ayuda urgente. |
| Accesibilidad | Contraste, foco visible, etiquetas, navegación por teclado y color no exclusivo. |

## 10.3 Dirección visual inicial

| Elemento | Dirección propuesta |
|---|---|
| Color primario | Azul profundo o índigo sereno para confianza, navegación y acciones principales. |
| Color secundario | Verde jade/turquesa suave para bienestar, progreso y estados positivos. |
| Acento cálido | Ámbar o coral suave para énfasis no crítico y recordatorios. |
| Fondo | Blanco cálido o gris azulado muy claro, evitando una sensación hospitalaria fría. |
| Alerta crítica | Rojo accesible acompañado de icono, texto y acción; reservado exclusivamente para crisis/errores críticos. |
| Tipografía | Sans serif contemporánea, altamente legible en móviles y con escala tipográfica clara. |
| Visuales | Formas abstractas, ondas, nodos, trayectorias, elementos de campus; no usar clichés de tristeza. |
| Movimiento | Microinteracciones breves y no invasivas; respetar preferencias de movimiento reducido. |

Los tokens finales de color, tipografía, espaciado, radios, sombras y estados se consolidarán en `DESIGN.md` después de iterar en Stitch.

## 10.4 Pantallas obligatorias en Stitch

| Flujo | Pantallas a prototipar |
|---|---|
| Acceso | Landing, registro, inicio de sesión, recuperación de contraseña. |
| Seguridad | Consentimiento, privacidad, aviso de límites LLM y pantalla de crisis. |
| Detección | Dashboard del estudiante, evaluación paso a paso, confirmación y resultado orientativo. |
| Orientación | Biblioteca, detalle de recurso, simulador, escenarios y checklist. |
| Preparación | Ficha editable, selector de campos, vista previa, QR activo/revocado/expirado. |
| Profesional | Login/panel de psicólogo, escaneo/ingreso de token y resumen autorizado. |
| Gestión | Panel de contenidos, revisión, publicación, auditoría y métricas agregadas. |

## 10.5 Flujo Stitch → implementación

```text
Casos de uso y requisitos
        ↓
Prompt detallado + referencias en Stitch
        ↓
Alternativas de prototipo
        ↓
Revisión de UX, accesibilidad, privacidad y lenguaje
        ↓
Sistema de diseño CampusMente (tokens y componentes)
        ↓
Implementación en Next.js + Tailwind CSS
        ↓
Conexión con contratos API y datos sintéticos
        ↓
Pruebas de interfaz, accesibilidad y responsividad
```

El código exportado por Stitch no se incorporará sin revisión. Todo componente debe cumplir:

- HTML semántico y etiquetas accesibles.
- Diseño responsive y mobile-first.
- Navegación por teclado, foco visible y manejo de modales.
- Contraste suficiente y estados no dependientes solo de color.
- Compatibilidad con los contratos API reales.
- Ausencia de secretos, datos personales reales o contenido sensible de demostración.

## 10.6 Biblioteca de componentes

El frontend incluirá un paquete interno de UI para evitar inconsistencias entre pantallas:

```text
packages/ui/
├── Button
├── Input
├── PasswordInput
├── Select
├── Checkbox
├── RadioGroup
├── TextArea
├── FormField
├── Card
├── Badge
├── Alert
├── CrisisAlert
├── Modal
├── Dialog
├── Stepper
├── ProgressIndicator
├── Timeline
├── ResourceCard
├── EmptyState
├── LoadingState
├── ErrorState
├── QrPassCard
├── PrivacyPreview
└── AccessibleLayout
```

Estos componentes deben usar tokens centralizados y soportar variantes, estados de carga, error, éxito, foco y modo responsive.

---

# 11. Backend NestJS

## 11.1 Organización modular

NestJS será el backend definitivo. Sus módulos reflejarán los módulos de negocio de CampusMente:

```text
apps/api/src/modules/
├── identity/
├── consent/
├── assessment/
├── detection/
├── crisis/
├── orientation-llm/
├── simulator/
├── qr-pass/
├── professional-panel/
├── content/
└── administration/
```

Estructura interna sugerida para módulos críticos:

```text
assessment/
├── domain/              # Entidades, value objects, políticas y puertos
├── application/         # Casos de uso, comandos, queries y DTOs aplicación
├── infrastructure/      # Repositorio Prisma, mappers y adaptadores
└── presentation/        # Controller NestJS, guards y validación HTTP
```

## 11.2 Middleware y controles de entrada

| Componente | Función |
|---|---|
| Authentication Guard | Verificar sesión y usuario activo. |
| Roles/Permissions Guard | Autorizar operaciones por rol y permiso. |
| Ownership Policy | Garantizar que estudiante solo acceda a sus recursos. |
| DTO Validation Pipe | Validar tipo, tamaño, formato y rangos. |
| Rate Limit Guard | Limitar login, QR, LLM y acciones sensibles. |
| Audit Interceptor | Generar eventos mínimos para operaciones relevantes. |
| Exception Filter | Ocultar detalles internos y estandarizar errores. |
| Crisis/Input Safety Policy | Interceptar señales críticas antes de LLM. |

---

# 12. Persistencia: PostgreSQL y Prisma

## 12.1 Decisión de base de datos

**PostgreSQL es la base de datos obligatoria de CampusMente.** Prisma ORM será la herramienta para definir el esquema, generar cliente tipado, ejecutar migraciones y sembrar datos sintéticos para desarrollo/demostración.

## 12.2 Dominios lógicos de datos

```text
identity       usuarios, roles, sesiones, consentimientos
assessment     instrumentos, evaluaciones, respuestas, puntajes, resultados, reglas
crisis         protocolos, contactos y eventos mínimos
orientation    tareas, versiones de prompt y telemetría mínima
simulator      etapas, escenarios y checklist
qr             fichas, pases, selección de campos, accesos y estados
content        recursos, versiones, revisiones, publicación y fragmentos RAG
administration auditoría, incidentes, configuración y métricas agregadas
```

## 12.3 RAG con pgvector

El contenido aprobado y publicado podrá dividirse en fragmentos y almacenarse con embeddings en PostgreSQL mediante `pgvector`.

```text
Recurso aprobado/publicado
        ↓
Extracción y fragmentación
        ↓
Generación de embedding
        ↓
Tabla de fragmentos RAG + vector + metadatos
        ↓
Búsqueda semántica por tarea permitida
        ↓
Contexto para Gemini
```

Reglas de seguridad:

- Borradores, contenido en revisión y archivado no se indexan o no se recuperan.
- Los fragmentos conservan fuente, versión, recurso y estado.
- Los datos de estudiantes no se indexan en pgvector para RAG durante Fase 1.
- Si no se encuentra contenido aprobado suficiente, el copiloto responde con límite seguro o deriva a recursos, no inventa información.

## 12.4 Transacciones y consistencia

| Operación | Garantía |
|---|---|
| Completar evaluación | Guardar respuestas, puntajes, resultado y versión de regla de forma consistente. |
| Crear QR | Guardar selección, proyección, token, expiración, estado y auditoría de forma consistente. |
| Revocar QR | Invalidar token y cambiar estado de forma atómica. |
| Consultar QR | Validar token/estado/rol y registrar consulta de forma consistente. |
| Publicar contenido | Cambiar estado y actualizar índice RAG mediante proceso coordinado/reintentable. |
| Cambiar rol | Actualizar rol y auditoría dentro de la misma operación. |

## 12.5 Estados del pase QR

| Estado inicial | Acción/condición | Estado resultante |
|---|---|---|
| ACTIVE | Primera consulta válida; vinculación atómica al psicólogo | CONSULTED |
| CONSULTED | Nueva consulta del mismo psicólogo autorizado | CONSULTED |
| ACTIVE o CONSULTED | Revocación por propietario o retirada del consentimiento QR | REVOKED |
| ACTIVE o CONSULTED | `now >= expires_at` | EXPIRED |
| REVOKED o EXPIRED | Cualquier intento de acceso | Denegado; estado terminal permanece |

La vista previa se persiste por separado y no es un pase activo. La vigencia es siete días desde creación y no se reinicia al consultar o descargar. El marcado de atención se almacena en `attended_at` y no crea un estado FINALIZED. La primera consulta y la revocación son transaccionales; una consulta no puede vincular el pase a dos psicólogos. No se sirve una respuesta sensible cacheada después de revocación, vencimiento o retirada de rol/consentimiento.

# 13. Integraciones externas y puertos

## 13.1 Puertos de salida

| Puerto | Propósito | Adaptador inicial |
|---|---|---|
| `UserRepositoryPort` | Usuarios, perfiles y roles | Prisma/PostgreSQL |
| `ConsentRepositoryPort` | Consentimientos versionados | Prisma/PostgreSQL |
| `AssessmentRepositoryPort` | Evaluaciones y resultados | Prisma/PostgreSQL |
| `RuleRepositoryPort` | Reglas y umbrales publicados | Prisma/PostgreSQL |
| `CrisisProtocolPort` | Contactos/mensajes validados | Prisma/PostgreSQL |
| `ContentRepositoryPort` | Recursos y versiones | Prisma/PostgreSQL |
| `KnowledgeRetrievalPort` | Recuperar fragmentos RAG aprobados | PostgreSQL + pgvector |
| `OrientationAssistantPort` | Solicitar orientación permitida | GeminiOrientationAdapter |
| `PassRepositoryPort` | Fichas, pases QR y accesos | Prisma/PostgreSQL |
| `TokenGeneratorPort` | Crear tokens opacos seguros | Node Crypto Adapter |
| `QrRendererPort` | Renderizar QR | QR library adapter |
| `EmailPort` | Verificación y recuperación | SMTP/provider adapter |
| `AuditPort` | Eventos de auditoría | Prisma/PostgreSQL |
| `MetricsPort` | Métricas agregadas | Prisma/PostgreSQL |
| `ClockPort` | Tiempo para TTL/expiración | System clock / Fake clock |
| `TransactionPort` | Coordinar transacciones | Prisma transaction adapter |

## 13.2 Gemini como adaptador aislado

```text
M05 Orientation Application Service
          │
          ▼
OrientationAssistantPort
          │
          ▼
GeminiOrientationAdapter
          │ HTTPS, clave solo backend
          ▼
Gemini API
```

La clave `GEMINI_API_KEY` reside exclusivamente en variables de entorno del backend. El frontend nunca conoce la clave ni llama directamente a Gemini.

## 13.3 Reglas de integración Gemini Free Tier

- No se enviarán nombres, correos, códigos de estudiante, tokens QR ni identificadores.
- No se enviarán respuestas individuales reales de PHQ-9/GAD-7 ni resultados individuales reales.
- No se enviarán textos libres personales reales de estudiantes ni eventos críticos.
- Se usarán tareas guiadas, plantillas, contenido RAG aprobado y datos exclusivamente sintéticos para demostración.
- Ante crisis, la llamada a Gemini queda bloqueada.
- Ante error/cuota agotada, se ofrece fallback hacia recursos, simulador o ficha manual.

---

# 14. Flujos arquitectónicos críticos

## 14.1 Evaluación sin crisis

```text
Next.js Student UI
        │ POST /assessments
        ▼
NestJS Auth Guard + RBAC + DTO Validation
        ▼
CompleteAssessmentUseCase
        ├── validar respuestas
        ├── calcular PHQ-9 y GAD-7 localmente
        ├── evaluar CrisisPolicy
        ├── clasificar resultado orientativo
        ├── persistir resultado + versiones
        ├── auditar evento mínimo
        ▼
JSON con resultado orientativo y siguientes acciones
        ▼
Next.js muestra resultado, recursos y simulador
```

## 14.2 Flujo de crisis

```text
Respuesta de evaluación / entrada permitida
        ▼
CrisisPolicy / InputSafetyPolicy
        ▼
¿Señal crítica?
  ├── No → flujo normal
  └── Sí → CrisisUseCase
               ├── obtiene protocolo/contactos publicados
               ├── audita evento mínimo
               ├── bloquea LLM y flujo ordinario
               ▼
             Respuesta fija: ayuda humana prioritaria
```

## 14.3 Flujo LLM/RAG

```text
Estudiante elige tarea guiada
        ▼
RequestOrientationUseCase
        ├── verifica sesión, consentimiento y tarea permitida
        ├── InputSafetyPolicy (riesgo, datos restringidos, inyección)
        ├── consulta KnowledgeRetrievalPort
        ├── construye prompt restrictivo versionado
        ├── llama GeminiOrientationAdapter
        ├── OutputSafetyPolicy
        ├── registra telemetría mínima
        ▼
Respuesta de orientación o fallback seguro
```

## 14.4 Crear QR

```text
Estudiante autenticado
        ▼
CreateQrPassUseCase
        ├── valida propiedad de ficha/resultado y consentimiento
        ├── valida selección granular
        ├── crea proyección autorizada
        ├── obtiene confirmación de vista previa
        ├── genera token criptográfico y expiración
        ├── transacción: pase + campos + auditoría
        ├── QR renderer con token opaco
        ▼
Next.js muestra QR, estado, vencimiento y revocación
```

## 14.5 Consulta QR profesional

```text
Psicólogo autenticado
        ▼
ConsultQrPassUseCase
        ├── valida sesión/rol
        ├── valida token, estado y expiración
        ├── recupera proyección autorizada
        ├── audita acceso
        ├── actualiza estado si política aplica
        ▼
Panel profesional muestra resumen orientativo
```

---

# 15. Modelo de seguridad

## 15.1 Capas de defensa

```text
1. HTTPS/TLS
2. Sesión segura con cookies HttpOnly/Secure/SameSite
3. Guards de autenticación y RBAC en NestJS
4. Validación DTO y rate limiting
5. Políticas de dominio: propiedad, crisis, QR y LLM
6. PostgreSQL/Prisma con consultas seguras y transacciones
7. Auditoría, métricas y logs minimizados
8. Secretos fuera del código y controles CI
```

## 15.2 Protección por activo

| Activo | Riesgo | Control principal |
|---|---|---|
| Contraseñas | Robo/fuerza bruta | Hash seguro, rate limit, recuperación temporal. |
| Evaluaciones | Acceso o alteración | Propiedad de recurso, RBAC, validación y trazabilidad. |
| Resultado | Diagnóstico indebido | Plantillas no diagnósticas y reglas locales versionadas. |
| Crisis | Respuesta insegura | Módulo independiente y contactos validados. |
| LLM | Inyección/fuga/alucinación | Filtros E/S, RAG aprobado, sin herramientas, fallback. |
| QR | Enumeración/divulgación | Token opaco, TTL, revocación, RBAC y auditoría. |
| Contenido | Obsolescencia/no validación | Estados, aprobación, versionado y archivado. |
| Secretos | Exposición | Variables de entorno, backend-only, `.gitignore`, CI secrets. |

---

# 16. Estrategia de implementación

## 16.1 Enfoque: Stitch + contract-first + desarrollo vertical

No se construirá todo el backend antes de iniciar frontend ni todas las pantallas antes de tener contratos/API. Se trabajará por **flujos verticales completos**.

> **Proceso adoptado:** prototipo visual en Stitch → contrato de API → backend NestJS → frontend Next.js → pruebas automatizadas y manuales.

Definir contratos de API explícitos tempranamente ayuda a reducir incompatibilidades entre interfaz y backend, y permite utilizar mocks mientras un flujo termina de implementarse. 

## 16.2 Flujos verticales priorizados

| Orden | Flujo | Diseño Stitch | Backend NestJS | Frontend Next.js | Pruebas |
|---:|---|---|---|---|---|
| 1 | Identidad y consentimiento | Registro, login, consentimiento | Usuarios, sesiones, RBAC, consentimiento | Formularios y rutas protegidas | Auth, RBAC, E2E |
| 2 | Detección responsable | Cuestionario, progreso, resultado | PHQ/GAD, reglas, persistencia | Evaluación y resultado | Puntajes, validación |
| 3 | Crisis | Botón urgente, pantalla prioritaria | CrisisPolicy, contactos, auditoría | Acceso urgente y alertas | Prioridad/0 llamadas LLM |
| 4 | Simulador y recursos | Timeline, escenarios, checklist | Contenido, etapas, checklist | Biblioteca y simulador | Navegación/accesibilidad |
| 5 | Ficha y QR | Ficha, selector, preview, QR | Fichas, tokens, estados | UI QR y revocación | TTL, revocación, privacidad |
| 6 | Panel profesional | Escaneo/ingreso, resumen | Consulta QR, autorización/auditoría | Panel psicólogo | Permisos y trazabilidad |
| 7 | Copiloto LLM/RAG | Tareas guiadas y fallback | Filtros, RAG, Gemini adapter | Interfaz de orientación | Red-team y degradación |
| 8 | Administración | Roles, contenido, métricas | Gestión/auditoría/métricas | Paneles administrativos | Agregación/permisos |

## 16.3 Justificación del orden

- La evaluación y crisis son el núcleo responsable; se implementan antes de IA.
- El simulador y QR son los diferenciadores del proyecto y se desarrollan con flujos completos.
- Gemini se integra después de tener contenido validado, crisis, filtros y fallback.
- Cada flujo permite validar modelo de datos, APIs, UX y seguridad de manera temprana.

---

# 17. Contratos iniciales de API

La especificación OpenAPI completa se creará en el documento de API. Las áreas iniciales son:

```text
POST   /auth/register
POST   /auth/login
POST   /auth/logout
POST   /auth/password-recovery

POST   /consents/accept
GET    /consents/current

POST   /assessments
GET    /assessments/{id}
GET    /assessments/mine

GET    /crisis/guidance

GET    /resources
GET    /resources/{slug}
GET    /simulator/stages
POST   /checklists

POST   /preparation-sheets
GET    /preparation-sheets/mine

POST   /qr-passes
GET    /qr-passes/mine
POST   /qr-passes/{id}/revoke
POST   /professional/qr-passes/consult

POST   /orientation/tasks/{taskId}

POST   /content
POST   /content/{id}/versions/{versionId}/submit-review
POST   /content/{id}/publish

GET    /admin/metrics
GET    /admin/audit-events
```

Los endpoints se implementarán progresivamente con cada flujo vertical; no todos son necesarios en el primer incremento.

---

# 18. Infraestructura y entornos

## 18.1 Entornos

| Entorno | Propósito | Datos permitidos |
|---|---|---|
| Desarrollo local | Construcción diaria | Solo datos sintéticos. |
| Pruebas/CI | Automatización de pruebas | Fixtures y datos sintéticos efímeros. |
| Demostración | Presentación académica | Solo cuentas, textos, QR y evaluaciones ficticias. |
| Producción institucional futura | Uso real, sujeto a validación | Requiere aprobación clínica, legal e institucional. |

## 18.2 Docker Compose local

```text
services:
  web:          Next.js
  api:          NestJS
  postgres:     PostgreSQL + pgvector
  mail-dev:     Servicio de correo de desarrollo opcional
```

## 18.3 Variables de entorno

```text
NODE_ENV=
WEB_URL=
API_URL=
PORT=
DATABASE_URL=
SESSION_SECRET=
TOKEN_ENCRYPTION_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=
EMAIL_FROM=
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
QR_DEFAULT_TTL_MINUTES=
LLM_RATE_LIMIT_PER_HOUR=
```

Ningún valor real debe incluirse en Git, capturas, documentación pública, prompts de Stitch ni clientes frontend.

---

# 19. Pruebas arquitectónicas

| Nivel | Herramienta | Enfoque |
|---|---|---|
| Unitarias | Jest | Puntajes, reglas, crisis, QR states, filtros LLM. |
| Integración | Jest + Prisma/Test DB | Repositorios, transacciones, RBAC, auditoría. |
| API | Supertest | Controllers, DTOs, guards, errores y permisos. |
| E2E | Playwright | Registro → evaluación → simulador → QR → panel psicólogo. |
| Seguridad | Tests API/manuales | IDOR, roles, token QR, rate limit, validación. |
| LLM red-team | Suite documentada + mocks/Gemini controlado | Crisis, diagnóstico, medicación, inyección, fuga. |
| Rendimiento | Métricas de pruebas | Evaluación/crisis <1s; QR/consulta <2s en demo. |
| Accesibilidad | Playwright + revisión manual | Teclado, foco, labels, contraste, zoom y móvil. |

---

# 20. Trade-offs y riesgos

| Decisión | Beneficio | Costo | Mitigación |
|---|---|---|---|
| Next.js + NestJS separados | Arquitectura explícita y API robusta | Dos aplicaciones a configurar | Monorepo, Docker Compose y contratos compartidos. |
| TypeScript full-stack | Tipos coherentes y productividad con IA | Curva de tipos/configuración | Plantillas, linting y convenciones. |
| Stitch para UI | Diseño rápido, llamativo y menos genérico | Exportación no es producción | Refactor a componentes accesibles. |
| PostgreSQL + Prisma | Consistencia/migraciones/tipado | Configuración inicial mayor que SQLite | Docker y seed sintético. |
| Gemini Free Tier restringido | Prototipo sin presupuesto y menor exposición | Personalización limitada | Ficha manual, RAG y fallbacks. |
| pgvector | RAG en misma base | Setup/extensión adicional | Mantener `KnowledgeRetrievalPort` intercambiable. |
| QR tokenizado | Privacidad alta | Requiere backend y estado | TTL, revocación, RBAC, auditoría. |
| Monolito modular | Menos complejidad operativa | No escala independientemente por módulo | Puertos/módulos claros; evolución futura. |

---

# 21. Evolución futura

| Evolución | Extensión prevista |
|---|---|
| Radar de bienestar adaptativo | Nuevo módulo de check-ins y tendencias longitudinales. |
| EMA/JITAI | Scheduler, notificaciones y reglas temporales con consentimiento específico. |
| App móvil | Nuevo adaptador de presentación que reutiliza API y casos de uso. |
| Calendario académico | `CalendarPort` y módulo de carga académica. |
| Modelos ML explicables | `RiskModelPort`, evaluación de sesgo y validación clínica. |
| Apoyo entre pares | Módulo aislado con moderación, capacitación y políticas propias. |
| Proveedor institucional LLM | Nueva implementación de `OrientationAssistantPort`. |
| Integración institucional | Nuevo adaptador, sin modificar núcleo de evaluación, crisis y QR. |

---

# 22. Decisiones pendientes para ADR

1. Política QR cerrada: siete días, vinculación al primer psicólogo, reapertura solo por ese profesional, revocación en cualquier momento y reexhibición/descarga por propietario.
2. Elección concreta de proveedor para correo en entorno demo.
3. Plataforma de despliegue demo y PostgreSQL administrado.
4. Estrategia exacta de generación de embeddings para pgvector.
5. Política de retención/desactivación/eliminación de datos del prototipo.
6. Herramientas concretas de observabilidad.
7. Umbrales, reglas y contactos del protocolo de crisis tras validación institucional.
8. Tokens de diseño definitivos después de las iteraciones en Stitch.

---

# 23. Criterios de aceptación de arquitectura

La arquitectura se considera aprobada si:

- [ ] El frontend se implementa con Next.js, TypeScript y Tailwind CSS.
- [ ] El backend se implementa con NestJS y TypeScript.
- [ ] PostgreSQL es la única base de datos principal y Prisma gestiona persistencia/migraciones.
- [ ] Google Stitch se usa para prototipos y sistema visual, con implementación revisada en componentes accesibles.
- [ ] Gemini opera solo desde backend mediante adaptador y sin datos sensibles reales en Free Tier.
- [ ] pgvector recupera solamente contenido aprobado/publicado para RAG.
- [ ] Evaluación, crisis, QR, recursos y simulador no dependen de Gemini.
- [ ] QR usa token opaco, expiración, revocación, autorización profesional y auditoría.
- [ ] La construcción se hace por flujos verticales contract-first, no backend completo antes de frontend.
- [ ] La solución mantiene principios de monolito modular y arquitectura hexagonal.

---

# 24. Siguiente documento

El siguiente entregable será:

> **07-vistas-c4-campusmente.md**

Incluirá vistas C4 en Mermaid: contexto, contenedores, componentes y despliegue, alineadas con Stitch, Next.js, NestJS, PostgreSQL, Prisma, Gemini y pgvector.


---

# Frontera HTTP y manejo de tokens

El navegador llama al backend NestJS mediante la URL pública configurada y `credentials: include`; Next.js no duplica lógica clínica ni se define como BFF. En contenedores, llamadas server-side usan la URL interna `http://api:3001`; el navegador nunca usa nombres internos Docker. Cada entorno define una lista exacta CORS, sin wildcard con credenciales, cookies HttpOnly y validación de origen/token CSRF para escrituras. La misma política aplica a operaciones iniciadas desde SSR.

El token QR se genera con 32 bytes criptográficamente aleatorios. Se conserva SHA-256 para lookup y una copia cifrada autenticada AES-256-GCM para regenerar la imagen al propietario. La clave permanece fuera de la base de datos y del frontend; almacenar nonce, tag y key_id, y prever rotación. Nunca registrar token, hash, imagen QR o claves en logs. La consulta de la imagen usa autorización de propietario y `Cache-Control: no-store`; no cambia expiración ni selección congelada.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-34 | POR_IMPLEMENTAR | Guía fija versionada en runtime; DB ausente mensaje limitado sincero; mantener sesión requerida en Fase 1. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
