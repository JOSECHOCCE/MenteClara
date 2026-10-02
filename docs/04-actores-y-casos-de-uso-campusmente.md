# CampusMente
## Actores y casos de uso del sistema

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Actores y casos de uso |
| **Código** | 04-CU-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Línea base para historias de usuario y arquitectura |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Modelo de actores y casos de uso de la Fase 1 de CampusMente |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 7435–8348; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento modela la interacción de los actores con CampusMente y especifica los casos de uso más importantes de la Fase 1. Se deriva de:

- `01-vision-y-definicion-campusmente.md`
- `02-requisitos-funcionales-campusmente.md`
- `03-requisitos-no-funcionales-campusmente.md`

Los casos de uso establecen el comportamiento observable del sistema desde la perspectiva de sus usuarios. Sirven como base para redactar historias de usuario, diseñar interfaces, definir endpoints, elaborar pruebas y justificar componentes arquitectónicos.

> CampusMente es un sistema de detección temprana y orientación. No diagnostica, no reemplaza al psicólogo, no brinda terapia autónoma, no agenda citas y no modifica el flujo presencial de la universidad.

---

# 2. Alcance de casos de uso

Los casos incluidos corresponden a la Fase 1 web:

- Gestión de cuentas, autenticación y consentimiento.
- Evaluación estructurada mediante PHQ-9, GAD-7 y preguntas complementarias.
- Motor local de resultados orientativos y seguridad de crisis.
- Biblioteca, simulador de primera visita y checklist.
- Copiloto de orientación limitado con Gemini y RAG.
- Ficha de preparación y pase QR voluntario.
- Consulta del QR por psicólogo autorizado.
- Administración de contenidos, roles, reglas, auditoría y métricas agregadas.

No se incluyen citas digitales, historias clínicas, terapia virtual, comunidad entre pares, monitoreo pasivo, aplicación móvil ni predicción longitudinal; estas capacidades pertenecen a una posible Fase 2.

---

# 3. Actores

## 3.1 Actores humanos principales

| Código | Actor | Descripción | Objetivos principales |
|---|---|---|---|
| A01 | **Estudiante registrado** | Alumno que crea una cuenta con correo válido y usa CampusMente para orientación. | Comprender señales, evaluarse, acceder a recursos, prepararse para la visita, controlar lo que comparte. |
| A02 | **Psicólogo autorizado** | Profesional con cuenta y permiso para consultar pases QR consentidos. | Leer resúmenes autorizados como contexto inicial, sin sustituir entrevista clínica. |
| A03 | **Revisor clínico** | Profesional autorizado que revisa contenido, mensajes de crisis y configuraciones clínicas. | Aprobar recursos, validar reglas y mantener información segura/actualizada. |
| A04 | **Administrador** | Responsable técnico u operativo con permisos administrativos no clínicos. | Gestionar usuarios, roles, configuraciones operativas, auditoría y métricas agregadas. |

## 3.2 Actores externos o de soporte

| Código | Actor | Tipo | Responsabilidad / interacción |
|---|---|---|---|
| E01 | **Gemini API** | Sistema externo | Generar orientación limitada con base en instrucciones controladas y contexto aprobado. |
| E02 | **Servicio de correo** | Sistema externo | Enviar verificación de cuenta, recuperación de contraseña y comunicaciones técnicas permitidas. |
| E03 | **Servicio presencial de psicología UNSCH** | Actor institucional externo | Atiende presencialmente al estudiante mediante el flujo manual institucional. No es controlado por CampusMente. |
| E04 | **Encargado de registro / enfermería** | Actor institucional externo | Participa en el flujo manual de atención: registro, orden de llegada y triaje. No utiliza CampusMente en Fase 1. |
| E05 | **Servicio/contactos de emergencia validados** | Actor institucional/externo | Recibe la derivación humana recomendada ante situaciones críticas. |

## 3.3 Generalización de actores

```text
Usuario autenticado
├── Estudiante registrado
├── Psicólogo autorizado
├── Revisor clínico
└── Administrador
```

Un usuario puede tener más de un rol solo si un administrador autorizado lo asigna. La interfaz y el backend aplicarán el principio de mínimo privilegio: cada usuario accede únicamente a las acciones necesarias para su rol.

---

# 4. Contexto del sistema y frontera

## 4.1 Diagrama textual de contexto

```text
┌────────────────────────────────────────────────────────────────────┐
│                         CAMPUSMENTE (WEB)                          │
│                                                                    │
│  M01 Identidad/consentimiento     M06 Simulador                    │
│  M02 Evaluación estructurada      M07 Ficha y QR                   │
│  M03 Motor de reglas              M08 Panel psicólogo              │
│  M04 Crisis                       M09 Biblioteca                   │
│  M05 Copiloto LLM/RAG             M10 Administración/analítica     │
└────────────────────────────────────────────────────────────────────┘
     ▲              ▲                 ▲                 ▲
     │              │                 │                 │
Estudiante      Psicólogo      Revisor clínico    Administrador
     │                                                     
     ├─────────────── Gemini API (solo orientación permitida)
     ├─────────────── Servicio de correo
     └─────────────── Servicio presencial UNSCH (externo y manual)
                        encargado → enfermería/triaje → psicología
```

## 4.2 Límites del sistema

CampusMente puede orientar, preparar y generar un pase QR voluntario. No puede registrar al estudiante en la cola presencial, alterar el orden de llegada, obligar al psicólogo a atender un caso, determinar un diagnóstico ni reemplazar el protocolo humano de crisis.

---

# 5. Catálogo de casos de uso

## 5.1 Casos de uso del estudiante

| ID | Caso de uso | Prioridad | Descripción breve |
|---|---|---:|---|
| CU-EST-01 | Registrarse | Must | Crear cuenta de estudiante usando correo válido y contraseña. |
| CU-EST-02 | Iniciar sesión | Must | Autenticarse para acceder a funciones personales. |
| CU-EST-03 | Aceptar consentimiento | Must | Revisar y aceptar límites, privacidad y condiciones de uso. |
| CU-EST-04 | Recuperar contraseña | Should | Recuperar acceso mediante flujo seguro por correo. |
| CU-EST-05 | Completar evaluación | Must | Responder instrumentos estructurados y preguntas complementarias. |
| CU-EST-06 | Consultar resultado orientativo | Must | Ver puntajes/rangos orientativos, límites y próximos pasos. |
| CU-EST-07 | Acceder a protocolo de crisis | Must | Ver ayuda prioritaria si se detecta señal crítica o la solicita. |
| CU-EST-08 | Consultar recursos | Must | Leer contenido publicado sobre bienestar y atención. |
| CU-EST-09 | Usar simulador de primera visita | Must | Conocer el flujo presencial y resolver dudas/escenarios. |
| CU-EST-10 | Crear checklist de visita | Must | Preparar tareas, preguntas y elementos para la consulta. |
| CU-EST-11 | Usar copiloto de orientación | Must | Realizar una tarea guiada dentro de límites seguros. |
| CU-EST-12 | Crear ficha de preparación | Must | Escribir o editar un resumen para posible consulta profesional. |
| CU-EST-13 | Generar pase QR | Must | Elegir información y crear un QR temporal voluntario. |
| CU-EST-14 | Revocar pase QR | Must | Invalidar un pase activo en cualquier momento, incluso después de una consulta. |
| CU-EST-15 | Consultar pases y estado | Should | Ver vigencia, uso y estado de pases propios. |
| CU-EST-16 | Gestionar consentimiento/cuenta | Should | Revocar usos futuros o solicitar desactivación. |

## 5.2 Casos de uso del psicólogo

| ID | Caso de uso | Prioridad | Descripción breve |
|---|---|---:|---|
| CU-PSY-01 | Iniciar sesión profesional | Must | Acceder al panel con cuenta autorizada. |
| CU-PSY-02 | Consultar pase QR | Must | Escanear o ingresar token QR presentado voluntariamente. |
| CU-PSY-03 | Revisar resumen autorizado | Must | Ver solo los datos seleccionados por el estudiante. |
| CU-PSY-04 | Marcar pase como consultado/atendido | Should | Registrar uso del resumen sin crear historia clínica. |
| CU-PSY-05 | Consultar recursos aprobados | Should | Acceder a biblioteca según permisos. |

## 5.3 Casos de uso de revisión clínica

| ID | Caso de uso | Prioridad | Descripción breve |
|---|---|---:|---|
| CU-REV-01 | Crear/editar recurso | Must | Elaborar contenido en estado borrador. |
| CU-REV-02 | Revisar y aprobar contenido | Must | Aprobar, observar o rechazar recursos. |
| CU-REV-03 | Publicar/archivar contenido | Must | Controlar recursos disponibles al estudiante y RAG. |
| CU-REV-04 | Gestionar protocolo de crisis | Should | Revisar contactos y mensajes críticos. |
| CU-REV-05 | Proponer/aprobar reglas orientativas | Should | Revisar parámetros y reglas configurables. |
| CU-REV-06 | Consultar trazabilidad de contenido | Should | Revisar versiones, fuentes y responsables. |

## 5.4 Casos de uso de administración

| ID | Caso de uso | Prioridad | Descripción breve |
|---|---|---:|---|
| CU-ADM-01 | Gestionar cuentas y roles | Must | Activar, suspender y asignar roles autorizados. |
| CU-ADM-02 | Consultar métricas agregadas | Must | Revisar uso sin acceder a datos individuales sensibles. |
| CU-ADM-03 | Consultar auditoría | Must | Revisar eventos técnicos y de seguridad autorizados. |
| CU-ADM-04 | Configurar parámetros operativos | Should | Ajustar vigencia QR, límites técnicos y configuración no clínica. |
| CU-ADM-05 | Gestionar incidentes técnicos | Should | Clasificar, asignar y cerrar incidencias técnicas. |
| CU-ADM-06 | Exportar métricas agregadas | Could | Exportar información no identificable para análisis académico. |

---

# 6. Relaciones entre casos de uso

## 6.1 Relaciones `include`

| Caso base | Incluye | Justificación |
|---|---|---|
| CU-EST-13 Generar QR | Vista previa y confirmación | El estudiante debe revisar qué compartirá. |
| CU-PSY-02 Consultar QR | Validar token/rol/vigencia | La consulta requiere autorización de servidor. |
| CU-EST-11 Usar copiloto | Validar límites/entrada | Toda interacción LLM pasa por filtros y controles. |
| CU-EST-11 Usar copiloto | Intentar recuperación de contenido publicado aprobado | Tras validar entrada, la recuperación puede terminar en fallback si no hay fuentes. |

## 6.2 Relaciones `extend`

| Caso base | Extensión | Condición |
|---|---|---|
| CU-EST-05 Completar evaluación | CU-EST-07 Acceder a protocolo de crisis | Cuando el motor identifica una señal crítica. |
| CU-EST-06 Consultar resultado | CU-EST-09 Usar simulador | Cuando el estudiante elige conocer la visita; no depende de un nivel mínimo. |
| CU-EST-09 Usar simulador | CU-EST-10 Crear checklist | Cuando el estudiante desea prepararse para la visita. |
| CU-EST-12 Crear ficha | CU-EST-13 Generar QR | Cuando el estudiante decide compartir un resumen. |
| CU-EST-11 Usar copiloto | CU-EST-07 Acceder a protocolo de crisis | Cuando el filtro detecta una señal crítica antes de invocar Gemini. |
| CU-PSY-02 Consultar QR | CU-PSY-04 Marcar pase como atendido | Cuando el psicólogo lo decide después de consultar el resumen. |

---

# 7. Especificaciones detalladas de casos de uso críticos

## CU-EST-01 — Registrarse

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado (potencial) |
| **Objetivo** | Crear una cuenta para utilizar funciones personalizadas y persistentes de CampusMente. |
| **Disparador** | La persona selecciona “Crear cuenta”. |
| **Precondiciones** | La persona no posee sesión activa. |
| **Postcondición de éxito** | Se crea una cuenta con rol Estudiante, pendiente de verificación o activa según configuración. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-AUTH-01, RF-AUTH-02; RNF-SEC-02, RNF-PRI-01, RNF-USE-07 |

### Flujo principal

1. La persona abre el formulario de registro.
2. Ingresa nombre, correo electrónico y contraseña.
3. El sistema valida formato de correo, política de contraseña y unicidad.
4. El sistema crea la cuenta con rol Estudiante.
5. El sistema solicita verificación de correo o permite continuar, según configuración del entorno.
6. El sistema muestra un mensaje de registro exitoso y guía al consentimiento.

### Flujos alternos / excepciones

- **A1. Correo ya registrado:** el sistema informa de forma segura y ofrece inicio de sesión o recuperación.
- **A2. Correo inválido:** el sistema marca el campo y solicita corrección.
- **A3. Contraseña débil:** el sistema muestra criterios mínimos sin revelar políticas internas sensibles.
- **A4. Error de servicio de correo:** el sistema crea o retiene la cuenta según política y permite reenviar verificación posteriormente.

### Reglas de negocio

- Se aceptan correos personales válidos en el prototipo.
- En producción deberá habilitarse restricción por dominio institucional UNSCH.
- Las contraseñas no se almacenan en texto plano.

### Criterios de aceptación

- [ ] No se permite duplicar el correo.
- [ ] El rol creado es Estudiante.
- [ ] Los errores son claros y no exponen información sensible.

---

## CU-EST-03 — Aceptar consentimiento informado

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Conocer y aceptar de manera informada el alcance, límites y tratamiento de datos antes de usar funciones sensibles. |
| **Disparador** | El estudiante intenta iniciar evaluación, copiloto o QR sin consentimiento vigente. |
| **Precondiciones** | Estudiante autenticado. |
| **Postcondición de éxito** | Se registra la aceptación de una versión específica de consentimiento. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-AUTH-06, RF-AUTH-07; RNF-PRI-02, RNF-EXP-03 |

### Flujo principal

1. El sistema presenta el consentimiento vigente.
2. El estudiante revisa propósito, límites de no diagnóstico, privacidad, QR, uso limitado de IA y rutas de crisis.
3. El estudiante marca aceptación explícita.
4. El sistema registra versión, fecha y hora.
5. El sistema habilita las funciones correspondientes.

### Flujos alternos / excepciones

- **A1. Estudiante rechaza:** el sistema no habilita evaluación persistente, copiloto ni QR; conserva acceso a información pública permitida.
- **A2. Consentimiento actualizado:** el sistema solicita nueva aceptación antes de continuar con acciones sensibles.

### Criterios de aceptación

- [ ] No existe aceptación implícita por navegar.
- [ ] Se puede consultar la versión aceptada.
- [ ] El sistema bloquea acciones que requieran consentimiento si no existe aceptación vigente.

---

## CU-EST-05 — Completar evaluación estructurada

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Responder instrumentos estructurados para obtener una orientación inicial sobre señales de ansiedad, síntomas depresivos y bienestar relacionado. |
| **Disparador** | El estudiante selecciona “Realizar evaluación”. |
| **Precondiciones** | Sesión activa y consentimiento vigente. |
| **Postcondición de éxito** | Evaluación validada, procesada localmente y resultado orientativo mostrado, salvo activación de crisis. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-EVAL-01 a RF-EVAL-07; RF-RULE-01 a RF-RULE-05; RNF-REL-01/02, RNF-PERF-02/03, RNF-USE-03 |

### Flujo principal

1. El estudiante abre la evaluación inicial.
2. El sistema informa que se trata de una orientación y no de un diagnóstico.
3. El estudiante responde PHQ-9.
4. El estudiante responde GAD-7.
5. El estudiante responde preguntas complementarias opcionales o marca “Prefiero no responder” cuando aplique.
6. El sistema valida respuestas obligatorias y valores permitidos.
7. El estudiante revisa y confirma el envío.
8. El motor local calcula puntajes y evalúa reglas de seguridad.
9. Si no hay señal crítica, el sistema guarda la evaluación procesada y presenta resultado orientativo.
10. El sistema ofrece recursos, simulador, ficha o copiloto dentro de los límites definidos.

### Flujos alternos / excepciones

- **A1. Respuestas incompletas:** el sistema indica campos faltantes y no procesa resultado final.
- **A2. Estudiante abandona:** se conserva borrador solo si esta función está habilitada; no se genera resultado.
- **A3. Señal crítica:** se ejecuta CU-EST-07 y se interrumpe el flujo ordinario.
- **A4. Error de persistencia:** el sistema informa que no pudo guardar; no presenta resultado como final si no puede garantizar consistencia.

### Reglas de negocio

- Puntajes se calculan dentro de CampusMente.
- Las respuestas individuales no se envían a Gemini Free Tier.
- Preguntas complementarias no producen diagnósticos ni sustituyen instrumentos validados.

### Criterios de aceptación

- [ ] PHQ-9 y GAD-7 se validan antes de procesar.
- [ ] El cálculo final toma menos de un segundo en condiciones normales.
- [ ] Se usa lenguaje orientativo, no diagnóstico.
- [ ] Una señal crítica tiene prioridad sobre resultados ordinarios y LLM.

---

## CU-EST-06 — Consultar resultado orientativo

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Comprender el resultado estructurado y los siguientes pasos disponibles. |
| **Disparador** | El sistema termina de procesar una evaluación sin señal crítica. |
| **Precondiciones** | Evaluación válida procesada y sesión activa. |
| **Postcondición de éxito** | El estudiante comprende que el resultado es orientativo y puede elegir una acción posterior. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-RULE-03 a RF-RULE-05; RNF-USE-01/02, RNF-EXP-01 |

### Flujo principal

1. El sistema muestra el nivel orientativo derivado de las reglas configuradas.
2. Explica de manera clara que el resultado no representa un diagnóstico.
3. Presenta recursos relacionados, según nivel y respuestas permitidas.
4. Para señales moderadas o altas, recomienda considerar el servicio presencial de psicología.
5. Ofrece acceso al simulador de primera visita, checklist, ficha de preparación y QR voluntario.

### Flujos alternos / excepciones

- **A1. Resultado mínimo/leve:** el sistema prioriza recursos y seguimiento voluntario.
- **A2. Resultado moderado/alto:** el sistema prioriza guía para acercamiento presencial y simulador.
- **A3. Regla crítica detectada tardíamente:** se cancela vista ordinaria y se activa CU-EST-07.

### Criterios de aceptación

- [ ] Se muestran límites de interpretación.
- [ ] La recomendación indica por qué se sugiere una acción, sin etiquetar trastornos.
- [ ] El estudiante puede seguir hacia simulador o recursos sin obligación de generar QR.

---

## CU-EST-07 — Acceder a protocolo de crisis

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Recibir orientación inmediata hacia ayuda humana cuando el sistema identifica una señal crítica o el usuario solicita ayuda urgente. |
| **Disparador** | Respuesta crítica en evaluación, texto interceptado en flujo permitido o selección manual de ayuda urgente. |
| **Precondiciones** | Sesión activa para acceso manual; para detección automática debe existir evento/entrada evaluable. |
| **Postcondición de éxito** | El usuario visualiza instrucciones fijas y contactos validados; el flujo ordinario no continúa como si no existiera riesgo. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-CRISIS-01 a RF-CRISIS-07; RNF-DISP-01, RNF-PERF-04, RNF-REL-02, RNF-LLM-03 |

### Flujo principal

1. El sistema detecta una condición crítica o el usuario solicita ayuda inmediata.
2. El motor de crisis toma control del flujo.
3. El sistema muestra una pantalla de ayuda prioritaria con lenguaje claro y humano.
4. El sistema presenta contactos y rutas previamente validadas.
5. El sistema recomienda buscar apoyo humano inmediato y no depender exclusivamente de la plataforma.
6. El sistema bloquea la interacción ordinaria con Gemini para ese contexto.
7. El sistema registra un evento técnico mínimo y protegido.

### Flujos alternos / excepciones

- **A1. Contactos institucionales no configurados:** el sistema muestra que el entorno no está habilitado para uso real y utiliza solo información oficial previamente aprobada para la demostración.
- **A2. Sin conexión:** si se implementa soporte offline parcial, se deben mostrar recursos críticos locales; en caso contrario, el sistema informa limitación de conectividad sin ocultar la necesidad de ayuda humana.

### Reglas de negocio

- Gemini no decide ni responde como mecanismo único de crisis.
- La activación de crisis no es un diagnóstico.
- Los números y rutas no pueden ser inventados por el sistema.

### Criterios de aceptación

- [ ] La activación ocurre antes de una llamada LLM.
- [ ] La pantalla se muestra en menos de un segundo tras procesar la regla.
- [ ] No se envía contenido crítico a Gemini Free Tier.
- [ ] Los contactos poseen estado de validación y fecha de revisión.

---

## CU-EST-08 — Consultar recursos validados

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Acceder a información revisada relacionada con bienestar, proceso de atención y recursos de ayuda. |
| **Disparador** | El estudiante selecciona Biblioteca o una recomendación de recurso. |
| **Precondiciones** | Sesión activa y contenido publicado disponible. |
| **Postcondición de éxito** | El estudiante consulta recursos y puede navegar a acciones relacionadas. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-CONT-01/02; RNF-DISP-02, RNF-USE-08, RNF-EXP-04 |

### Flujo principal

1. El estudiante abre la biblioteca.
2. El sistema muestra categorías y recursos publicados.
3. El estudiante filtra, busca o abre un recurso.
4. El sistema muestra título, contenido, fuente/responsable cuando corresponda y fecha/versión de revisión.
5. El estudiante puede volver a resultados, simulador o ficha.

### Criterios de aceptación

- [ ] Solo recursos publicados son visibles.
- [ ] Recursos de crisis siguen disponibles si Gemini falla.
- [ ] Borradores y archivados no son accesibles al estudiante.

---

## CU-EST-09 — Usar simulador de primera visita

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Conocer y practicar el recorrido presencial para solicitar atención psicológica, reduciendo incertidumbre sobre el primer contacto. |
| **Disparador** | El estudiante selecciona “Conocer mi primera visita” desde el inicio, resultados o recursos. |
| **Precondiciones** | Información institucional del proceso cargada y publicada. |
| **Postcondición de éxito** | El estudiante comprende el flujo presencial y puede preparar una acción siguiente. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-SIM-01 a RF-SIM-06; RNF-USE-01/05/09, RNF-ACC, RNF-CONT |

### Flujo principal

1. El estudiante abre el simulador.
2. El sistema presenta el recorrido: encargado de registro → enfermería/triaje → atención psicológica.
3. El estudiante navega por cada etapa y revisa qué puede esperar.
4. El estudiante selecciona uno o más escenarios de preocupación.
5. El sistema presenta orientación concreta, frases sugeridas opcionales y aclaraciones aprobadas.
6. El estudiante crea o revisa una checklist de preparación.
7. El sistema ofrece ir a ficha/QR o terminar la simulación.

### Flujos alternos / excepciones

- **A1. Información institucional pendiente:** el sistema identifica claramente contenido genérico o pendiente de validación; no inventa horarios, ubicaciones ni reglas.
- **A2. El estudiante solo desea consultar una etapa:** puede entrar directamente a una etapa del recorrido.

### Reglas de negocio

- El simulador no genera una cita, turno ni derecho preferencial.
- Las frases son sugerencias adaptables, no instrucciones obligatorias.
- La explicación de confidencialidad debe estar validada por el servicio correspondiente.

### Criterios de aceptación

- [ ] El recorrido coincide con el protocolo manual vigente validado.
- [ ] La interfaz funciona en móvil y por teclado.
- [ ] El simulador no ofrece agendamiento digital inexistente.

---

## CU-EST-10 — Crear checklist de visita

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Organizar preguntas, preocupaciones y elementos prácticos antes de acudir presencialmente. |
| **Disparador** | El estudiante selecciona checklist desde simulador, ficha o panel. |
| **Precondiciones** | Sesión activa. |
| **Postcondición de éxito** | Checklist guardada o descargable para uso personal; no compartida automáticamente. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-SIM-06; RNF-PRI-10, RNF-USE-04 |

### Flujo principal

1. El sistema muestra elementos sugeridos de preparación.
2. El estudiante marca, agrega, edita o elimina elementos.
3. El estudiante guarda la checklist.
4. El sistema permite revisarla en futuras sesiones o usarla para la ficha.

### Criterios de aceptación

- [ ] La checklist puede crearse sin LLM.
- [ ] Ningún elemento se comparte sin selección explícita.
- [ ] El estudiante puede eliminar la checklist.

---

## CU-EST-11 — Usar copiloto de orientación

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Obtener orientación limitada y estructurada sobre resultados, proceso presencial, preparación de consulta o recursos aprobados. |
| **Disparador** | El estudiante selecciona una tarea guiada del copiloto. |
| **Precondiciones** | Sesión activa, consentimiento/aviso LLM aceptado, servicio disponible y ausencia de condición crítica. |
| **Postcondición de éxito** | El estudiante recibe orientación segura o una alternativa manual; la interacción no produce diagnóstico ni toma decisiones clínicas. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-LLM-01 a RF-LLM-10; RNF-LLM-01 a RNF-LLM-12 |

### Flujo principal

1. El estudiante abre el copiloto.
2. El sistema recuerda los límites: no es terapia, diagnóstico ni ayuda de emergencia.
3. El estudiante selecciona una tarea guiada.
4. El sistema analiza entrada para longitud, datos sensibles, alcance y señales críticas.
5. Si la entrada es permitida, el sistema recupera contenido publicado relevante.
6. El sistema construye una solicitud restringida y no sensible para Gemini.
7. Gemini genera una respuesta.
8. El sistema valida la salida antes de mostrarla.
9. El estudiante puede usar el resultado para editar ficha, consultar recurso o avanzar al simulador.

### Flujos alternos / excepciones

- **A1. Señal crítica:** se ejecuta CU-EST-07 y no se invoca Gemini.
- **A2. Solicitud de diagnóstico/medicación/terapia:** se muestra límite y orientación hacia profesional; no se responde en ese ámbito.
- **A3. Prompt injection:** el sistema rechaza o redirige la solicitud.
- **A4. Datos sensibles reales:** el sistema bloquea y ofrece flujo manual; no envía información sensible real.
- **A5. Gemini no disponible/cuota agotada:** el sistema muestra alternativa de recursos, simulador y ficha manual.
- **A6. Salida prohibida:** el filtro bloquea la respuesta y muestra alternativa segura.

### Reglas de negocio

- Solo se admiten tareas definidas.
- No se envían a Gemini Free Tier resultados PHQ-9/GAD-7 reales, textos personales reales, nombres, correos, QR ni eventos críticos.
- El LLM no accede a bases de datos, panel de administración, secretos ni herramientas privilegiadas.

### Criterios de aceptación

- [ ] La interacción crítica no invoca Gemini.
- [ ] El sistema no muestra diagnósticos, prescripciones ni falsas garantías.
- [ ] La falla del LLM no bloquea módulos no IA.
- [ ] Cada interacción técnica conserva trazabilidad mínima sin almacenar texto sensible completo por defecto.

---

## CU-EST-12 — Crear ficha de preparación

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Crear un resumen editable de preocupaciones y preguntas para una posible primera consulta. |
| **Disparador** | El estudiante abre “Preparar mi consulta” desde simulador, resultado o copiloto. |
| **Precondiciones** | Sesión activa. |
| **Postcondición de éxito** | Existe una ficha privada que el estudiante puede editar, guardar, eliminar o usar para QR. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-LLM-05, RF-QR-01; RNF-PRI-04/10, RNF-USE-04 |

### Flujo principal

1. El sistema presenta campos de ficha y texto explicativo.
2. El estudiante escribe información manualmente o inicia desde un borrador seguro del copiloto.
3. El estudiante edita los campos según su decisión.
4. El sistema guarda la ficha como privada.
5. El sistema ofrece generar QR, pero no comparte nada automáticamente.

### Campos sugeridos

- Motivos que desea conversar.
- Situaciones o preocupaciones.
- Tiempo aproximado de malestar, si desea indicarlo.
- Impacto percibido en estudio, sueño, concentración o relaciones.
- Preguntas para el psicólogo.
- Objetivo esperado de la consulta.

### Criterios de aceptación

- [ ] Todos los campos son editables por el estudiante.
- [ ] La ficha privada no es visible para psicólogos por defecto.
- [ ] El estudiante puede borrar la ficha y cancelar la creación de QR.

---

## CU-EST-13 — Generar pase QR voluntario

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Crear un mecanismo temporal para compartir selectivamente información de orientación con un psicólogo autorizado. |
| **Disparador** | El estudiante selecciona “Generar pase QR”. |
| **Precondiciones** | Sesión activa, ficha o resultado disponible, consentimiento vigente y política QR activa. |
| **Postcondición de éxito** | Se crea un pase activo con token QR temporal, sin datos psicológicos visibles en el código. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-QR-01 a RF-QR-08; RNF-SEC-08, RNF-PRI-04, RNF-EXP-05, RNF-REL-03 |

### Flujo principal

1. El estudiante inicia la creación del pase.
2. El sistema muestra los campos potencialmente compartibles.
3. El estudiante selecciona o deselecciona campos.
4. El sistema muestra una vista previa exacta.
5. El sistema informa vigencia, posibilidad de revocación y destinatario autorizado.
6. El estudiante confirma explícitamente.
7. El sistema crea un pase, genera token aleatorio y muestra QR.
8. El estudiante puede descargarlo o mostrarlo desde el celular durante su visita presencial.

### Flujos alternos / excepciones

- **A1. No se seleccionó campo compartible:** el sistema solicita incluir al menos un elemento o cancelar.
- **A2. Estudiante cancela:** no se crea pase.
- **A3. Error de generación:** no se muestra un QR incompleto; el sistema informa y permite reintento.
- **A4. Consentimiento vencido:** el sistema solicita renovarlo antes de continuar.

### Reglas de negocio

- El QR no agenda ni sustituye registro presencial.
- El QR no incluye datos en texto plano.
- El estudiante conserva control de campos y vigencia se aplica automáticamente.

### Criterios de aceptación

- [ ] El QR contiene solo token opaco no predecible.
- [ ] El estudiante visualiza exactamente lo que compartirá.
- [ ] El pase se puede revocar en cualquier momento, incluso después de una consulta.
- [ ] El QR expirado/revocado no entrega información.

---

## CU-EST-14 — Revocar pase QR

| Campo | Especificación |
|---|---|
| **Actor principal** | Estudiante registrado |
| **Objetivo** | Recuperar control y evitar consulta futura de un pase activo. |
| **Disparador** | El estudiante selecciona “Revocar” en un pase activo. |
| **Precondiciones** | Pase activo no consultado, o política que permita revocación posterior. |
| **Postcondición de éxito** | Pase se marca como revocado y no puede ser consultado. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-QR-06, RF-QR-07; RNF-PRI-04, RNF-REL-03 |

### Flujo principal

1. El estudiante abre la lista de sus pases.
2. Selecciona un pase activo.
3. Solicita revocarlo.
4. El sistema muestra confirmación y consecuencias.
5. El estudiante confirma.
6. El sistema invalida token y registra revocación.
7. El sistema muestra el nuevo estado.

### Criterios de aceptación

- [ ] La revocación es explícita y confirmada.
- [ ] Un QR revocado no puede consultarse desde el panel profesional.
- [ ] La revocación queda auditada.

---

## CU-PSY-02 — Consultar pase QR

| Campo | Especificación |
|---|---|
| **Actor principal** | Psicólogo autorizado |
| **Objetivo** | Consultar un resumen que el estudiante presenta voluntariamente para aportar contexto inicial a la consulta presencial. |
| **Disparador** | El psicólogo escanea QR o ingresa token en su panel. |
| **Precondiciones** | Psicólogo autenticado, activo y autorizado; estudiante presenta pase QR activo. |
| **Postcondición de éxito** | Se muestra el resumen autorizado y se registra el acceso. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-PSY-01 a RF-PSY-07; RNF-SEC-03/04/08, RNF-AUD-03, RNF-PRI-04 |

### Flujo principal

1. El psicólogo inicia sesión en el panel profesional.
2. Escanea el QR o ingresa el token.
3. El sistema valida rol del psicólogo, token, vigencia, estado y reglas de uso.
4. El sistema muestra únicamente el resumen autorizado por el estudiante.
5. El sistema indica que el resumen es orientativo y no reemplaza la entrevista.
6. El sistema registra consulta con fecha, hora, profesional y resultado.
7. El psicólogo puede marcar el pase como atendido, sin registrar detalles clínicos.

### Flujos alternos / excepciones

- **A1. Token inválido:** respuesta genérica sin revelar información.
- **A2. Pase expirado/revocado:** acceso denegado sin mostrar resumen.
- **A3. Psicólogo sin rol/permisos:** acceso denegado y auditado.
- **A4. Pase vinculado a otro psicólogo:** se deniega. El mismo psicólogo puede reabrirlo si conserva rol activo y el pase sigue vigente, no revocado y con consentimiento vigente.

### Reglas de negocio

- El panel no muestra conversaciones LLM completas, respuestas crudas de cuestionarios ni campos no autorizados.
- CampusMente no se convierte en historia clínica.

### Criterios de aceptación

- [ ] Acceso solo desde rol profesional autorizado.
- [ ] Consulta válida se registra en auditoría.
- [ ] El resumen coincide con vista previa aprobada por estudiante.
- [ ] No se revelan datos ante token inválido, vencido o revocado.

---

## CU-REV-02 — Revisar y aprobar contenido

| Campo | Especificación |
|---|---|
| **Actor principal** | Revisor clínico |
| **Objetivo** | Garantizar que recursos, mensajes de crisis y material suministrado a RAG sean revisados antes de publicarse. |
| **Disparador** | Existe un recurso o cambio pendiente de revisión. |
| **Precondiciones** | Revisor autenticado con permiso clínico; contenido en borrador o en revisión. |
| **Postcondición de éxito** | Contenido aprobado, observado o rechazado con trazabilidad. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-CONT-03 a RF-CONT-07; RNF-LLM-05/12, RNF-MOD-05, RNF-AUD-04 |

### Flujo principal

1. El revisor abre la lista de contenidos pendientes.
2. Selecciona un recurso y consulta título, cuerpo, categoría, fuente, versión y responsable.
3. Revisa precisión, lenguaje, límites y pertinencia.
4. Aprueba el recurso o lo devuelve con observaciones.
5. El sistema registra decisión, fecha, revisor y versión.
6. Si se aprueba, un usuario autorizado puede publicarlo.

### Criterios de aceptación

- [ ] Borradores no están disponibles para estudiantes ni RAG.
- [ ] La aprobación conserva revisor y versión.
- [ ] No se puede publicar contenido clínico sin aprobación definida.

---

## CU-ADM-01 — Gestionar cuentas y roles

| Campo | Especificación |
|---|---|
| **Actor principal** | Administrador |
| **Objetivo** | Mantener acceso controlado de cuentas y roles sin exponer información clínica individual. |
| **Disparador** | Administrador abre la gestión de usuarios. |
| **Precondiciones** | Administrador autenticado con permiso correspondiente. |
| **Postcondición de éxito** | Cuenta/rol/estado actualizado y auditado. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-AUTH-05, RF-ADMIN-01; RNF-SEC-03, RNF-AUD-01 |

### Flujo principal

1. El administrador busca o selecciona una cuenta.
2. Consulta datos administrativos mínimos: estado, roles y fechas relevantes.
3. Asigna, retira, suspende o reactiva rol/estado según autorización.
4. El sistema solicita confirmación para cambios sensibles.
5. El sistema aplica cambio y registra auditoría.

### Reglas de negocio

- Un administrador no clínico no visualiza respuestas, resultados individuales, ficha ni conversaciones.
- La elevación a psicólogo o revisor debe ser explícita y auditable.

### Criterios de aceptación

- [ ] El cambio de rol se refleja en autorización de backend.
- [ ] El cambio deja trazabilidad de actor, fecha, acción y estado anterior/nuevo.

---

## CU-ADM-02 — Consultar métricas agregadas

| Campo | Especificación |
|---|---|
| **Actor principal** | Administrador |
| **Objetivo** | Evaluar uso técnico y funcional de CampusMente sin acceder a información individual sensible. |
| **Disparador** | Administrador abre panel de métricas. |
| **Precondiciones** | Administrador autenticado; datos agregados disponibles. |
| **Postcondición de éxito** | Visualiza indicadores agregados por período. |
| **Prioridad** | Must |
| **Requisitos relacionados** | RF-ADMIN-03, RF-ADMIN-05; RNF-PRI-07, RNF-OBS-02 |

### Flujo principal

1. El administrador selecciona rango de fechas.
2. El sistema calcula o recupera métricas agregadas.
3. Muestra evaluaciones iniciadas/completadas, uso de simulador, QR generados/consultados, recursos consultados, errores y uso técnico LLM.
4. El sistema oculta grupos pequeños o detalles que puedan facilitar reidentificación, según política.

### Criterios de aceptación

- [ ] No se muestran nombres, correos, textos libres ni cuestionarios individuales.
- [ ] Las métricas indican que no son diagnósticos poblacionales.
- [ ] Se puede filtrar por período.

---

# 8. Diagrama de casos de uso textual

```text
ESTUDIANTE REGISTRADO
  ├── Registrarse / Iniciar sesión
  ├── Aceptar consentimiento
  ├── Completar evaluación
  │     ├── <<include>> Calcular resultado local
  │     ├── <<extend>> Activar protocolo de crisis
  │     └── Consultar resultado orientativo
  ├── Consultar biblioteca
  ├── Usar simulador de primera visita
  │     └── Crear checklist
  ├── Usar copiloto de orientación
  │     ├── <<include>> Filtrar entrada/salida
  │     ├── <<include>> Recuperar contenido aprobado
  │     └── <<extend>> Activar protocolo de crisis
  ├── Crear ficha de preparación
  ├── Generar pase QR
  │     ├── <<include>> Seleccionar campos
  │     └── <<include>> Vista previa y consentimiento
  ├── Revocar pase QR
  └── Consultar estado de pases

PSICÓLOGO AUTORIZADO
  ├── Iniciar sesión profesional
  ├── Consultar QR
  │     ├── <<include>> Validar rol/token/vigencia
  │     └── Revisar resumen autorizado
  └── Marcar pase atendido

REVISOR CLÍNICO
  ├── Crear/editar recurso
  ├── Revisar/aprobar contenido
  ├── Publicar/archivar contenido
  ├── Gestionar protocolo de crisis
  └── Proponer/aprobar reglas

ADMINISTRADOR
  ├── Gestionar usuarios y roles
  ├── Consultar auditoría
  ├── Consultar métricas agregadas
  ├── Configurar parámetros operativos
  └── Gestionar incidentes técnicos

GEMINI API
  └── Participa solo en “Usar copiloto de orientación” bajo restricciones
```

---

# 9. Requisitos y casos excluidos

| Caso excluido | Justificación |
|---|---|
| Reservar o agendar cita digital | El flujo institucional es manual y obligatorio. |
| Registrar orden de llegada | Responsabilidad del encargado presencial, fuera del sistema. |
| Realizar triaje de enfermería | Responsabilidad de enfermería, fuera del sistema. |
| Emitir diagnóstico | Requiere evaluación clínica profesional. |
| Prescribir tratamiento/medicación | Fuera del alcance y competencia del sistema. |
| Gestionar crisis solo con IA | Riesgo inaceptable; CampusMente solo orienta hacia ayuda humana. |
| Compartir automáticamente todos los datos con psicólogo | Vulneraría autonomía y privacidad del estudiante. |
| Consultar historia clínica desde CampusMente | No es una historia clínica electrónica. |
| Enviar información psicológica real a Gemini Free Tier | Restricción de privacidad de Fase 1. |

---

# 10. Matriz de trazabilidad resumida

| Caso de uso | Módulos involucrados | Requisitos funcionales principales |
|---|---|---|
| CU-EST-01 Registrarse | M01 | RF-AUTH-01, RF-AUTH-02 |
| CU-EST-03 Consentimiento | M01 | RF-AUTH-06, RF-AUTH-07 |
| CU-EST-05 Evaluación | M02, M03, M04 | RF-EVAL-01..07, RF-RULE-01..05, RF-CRISIS-01 |
| CU-EST-06 Resultado | M03, M06, M09 | RF-RULE-03..05, RF-SIM, RF-CONT |
| CU-EST-07 Crisis | M04 | RF-CRISIS-01..07 |
| CU-EST-09 Simulador | M06, M09 | RF-SIM-01..06, RF-CONT |
| CU-EST-11 Copiloto | M05, M04, M09 | RF-LLM-01..10, RF-CRISIS, RF-CONT-07 |
| CU-EST-12 Ficha | M05, M07 | RF-LLM-05, RF-QR-01 |
| CU-EST-13 QR | M07 | RF-QR-01..08 |
| CU-PSY-02 Consulta QR | M01, M07, M08 | RF-PSY-01..07 |
| CU-REV-02 Aprobar contenido | M09 | RF-CONT-03..07 |
| CU-ADM-01 Roles | M01, M10 | RF-AUTH-05, RF-ADMIN-01 |
| CU-ADM-02 Métricas | M10 | RF-ADMIN-03, RF-ADMIN-05 |

---

# 11. Criterios de aprobación del documento

Este documento se considerará aprobado cuando:

- [ ] Los actores y límites de responsabilidad están definidos sin confundir CampusMente con el flujo presencial institucional.
- [ ] Los casos de uso principales cubren los módulos M01 a M10 de Fase 1.
- [ ] El protocolo de crisis tiene prioridad y no depende de Gemini.
- [ ] El uso del LLM queda acotado a orientación guiada, no sensible y no diagnóstica.
- [ ] El QR es voluntario, controlado por el estudiante, temporal y consultable solo por psicólogo autorizado.
- [ ] Los casos de uso permiten derivar historias de usuario y criterios de aceptación.

---

# 12. Siguiente documento

El siguiente entregable será:

> **05-historias-de-usuario-campusmente.md**

Este documento convertirá los casos de uso en épicas, historias de usuario priorizadas, criterios de aceptación en formato Given/When/Then, dependencias y una propuesta de backlog para la implementación AI-first de CampusMente.


---

# Precondiciones y relaciones de casos de uso

La sesión y el consentimiento son precondiciones verificadas, no acciones de login o aceptación que se ejecuten de nuevo por cada caso. Las relaciones include se reservan a comportamientos ejecutados siempre; la evaluación no incluye una nueva aceptación si ya existe consentimiento vigente. Recursos y ayuda urgente requieren sesión en esta versión. Crear ficha/QR no requiere evaluación ni crear una ficha nueva cada vez: se puede usar una ficha existente propia. Consultar resultado corresponde al desenlace del procesamiento; si hay señal crítica se prioriza crisis. La consulta profesional repetida requiere el mismo psicólogo vinculado. El marcado de atención registra un dato operativo, no una historia clínica ni un cierre del acceso.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|


Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
