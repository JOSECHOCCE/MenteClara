# CampusMente
## Requisitos no funcionales del sistema

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Requisitos no funcionales |
| **Código** | 03-RNF-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Línea base para arquitectura y decisiones técnicas |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Primera especificación de requisitos no funcionales de CampusMente |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 6378–7434; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito del documento

Este documento define los requisitos no funcionales de **CampusMente**, plataforma web de detección temprana y orientación psicológica universitaria. Estos requisitos describen las características de calidad que deben guiar el diseño, construcción, validación, despliegue y mantenimiento del sistema.

Mientras los requisitos funcionales responden a **qué debe hacer el sistema**, los requisitos no funcionales establecen **cómo debe comportarse**: con qué nivel de seguridad, privacidad, rendimiento, disponibilidad, accesibilidad, mantenibilidad, trazabilidad y control de IA.

Dado que CampusMente maneja información potencialmente relacionada con salud mental, los atributos de calidad prioritarios son:

1. **Privacidad y seguridad de información sensible.**
2. **Confiabilidad del motor de reglas y protocolo de crisis.**
3. **Usabilidad, accesibilidad y lenguaje no estigmatizante.**
4. **Disponibilidad de recursos críticos incluso si Gemini falla.**
5. **Modificabilidad de reglas, contenidos, QR y proveedor LLM.**
6. **Auditabilidad y explicabilidad de decisiones automatizadas.**

> **Nota de alcance:** Los valores cuantitativos definidos aquí corresponden a un prototipo académico web. Antes de un despliegue institucional real deberán ser revisados por responsables técnicos, jurídicos, clínicos e institucionales.

---

# 2. Convenciones, prioridad y verificación

## 2.1 Identificadores

Los requisitos no funcionales usan la nomenclatura:

```text
RNF-[CATEGORÍA]-[NÚMERO]
```

Ejemplos:

```text
RNF-SEC-01  Requisito de seguridad
RNF-PERF-02 Requisito de rendimiento
RNF-LLM-03  Requisito de seguridad de inteligencia artificial
```

## 2.2 Prioridades

| Prioridad | Significado |
|---|---|
| **Must** | Obligatorio para desarrollar, demostrar o probar CampusMente de forma responsable. |
| **Should** | Se implementa en Fase 1 tras sus dependencias; no se elimina por prioridad. |
| **Could** | Se implementa en la última etapa de la entrega completa de Fase 1. |

## 2.3 Métodos de verificación

| Código | Método | Descripción |
|---|---|---|
| **INS** | Inspección | Revisión documental, de configuración, interfaz o código. |
| **PRU** | Prueba | Ejecución de pruebas manuales, automáticas, de carga o seguridad. |
| **ANA** | Análisis | Revisión de métricas, logs, amenazas o resultados. |
| **DEM** | Demostración | Evidencia observable durante una demostración controlada. |

---

# 3. Drivers arquitectónicos y atributos de calidad

## 3.1 Drivers de negocio y calidad

| Driver | Implicación para la arquitectura |
|---|---|
| Manejo de información psicológica sensible | Autenticación, autorización, minimización de datos, cifrado, auditoría y consentimiento. |
| Protocolo de crisis no dependiente de IA | Motor de reglas local, rutas de ayuda independientes y degradación segura. |
| Gemini Free Tier | Adaptador aislado, control estricto de datos enviados, manejo de cuotas y funcionamiento sin LLM. |
| QR voluntario para psicólogo | Tokens opacos, caducidad, revocación, RBAC y trazabilidad de consulta. |
| Contenido clínico revisable | Versionado, flujos de aprobación y separación de roles clínicos/administrativos. |
| Sistema web académico | Arquitectura simple de desplegar, modular y probada; evitar complejidad operacional innecesaria. |
| Evolución futura | Interfaces para LLM, reglas y contenido; módulos desacoplados; configuración parametrizable. |

## 3.2 Priorización de atributos

| Prioridad | Atributo | Razón |
|---:|---|---|
| 1 | Seguridad y privacidad | El sistema procesa datos potencialmente sensibles y genera pases QR compartidos con profesionales. |
| 2 | Confiabilidad | Los cálculos de cuestionarios y rutas de crisis no pueden fallar silenciosamente. |
| 3 | Usabilidad y accesibilidad | El estudiante debe poder usar el sistema con baja fricción, incluso bajo estrés. |
| 4 | Disponibilidad y resiliencia | Crisis, recursos y evaluación deben seguir funcionando si el LLM o un servicio externo falla. |
| 5 | Modificabilidad | Las reglas, recursos y proveedor LLM cambiarán durante evolución y validación profesional. |
| 6 | Auditabilidad y explicabilidad | Debe ser posible comprender y revisar accesos, decisiones y contenido utilizado. |
| 7 | Rendimiento | Las tareas clave deben responder de manera fluida en conexión universitaria común. |

---

# 4. Seguridad

## 4.1 Objetivo

Proteger cuentas, sesiones, datos de evaluación, fichas, pases QR, contenido administrativo, claves de APIs y operaciones privilegiadas frente a accesos no autorizados, modificación, divulgación o abuso.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-SEC-01 | Transporte seguro | Must | INS, PRU |
| RNF-SEC-02 | Almacenamiento seguro de contraseñas | Must | INS, PRU |
| RNF-SEC-03 | Control de acceso por roles | Must | PRU, ANA |
| RNF-SEC-04 | Autorización del lado servidor | Must | PRU, INS |
| RNF-SEC-05 | Gestión de sesiones | Must | PRU, INS |
| RNF-SEC-06 | Protección contra fuerza bruta | Should | PRU |
| RNF-SEC-07 | Validación y sanitización de entradas | Must | PRU, INS |
| RNF-SEC-08 | Protección de QR/tokens | Must | PRU, ANA |
| RNF-SEC-09 | Gestión de secretos | Must | INS |
| RNF-SEC-10 | Manejo seguro de errores | Must | PRU, INS |
| RNF-SEC-11 | Dependencias seguras | Should | ANA |
| RNF-SEC-12 | Encabezados de seguridad web | Should | INS, PRU |

### RNF-SEC-01 — Transporte seguro

El sistema deberá utilizar HTTPS/TLS en todos los ambientes donde exista acceso remoto o demostración pública. Las solicitudes HTTP sin cifrado deberán redirigirse o bloquearse.

**Criterios verificables:**
- [ ] Todas las páginas autenticadas y APIs se sirven mediante HTTPS.
- [ ] Cookies de sesión usan las banderas `Secure`, `HttpOnly` y `SameSite` cuando aplique.
- [ ] No se transmiten contraseñas, tokens QR ni claves de API por HTTP plano.

### RNF-SEC-02 — Almacenamiento seguro de contraseñas

Las contraseñas no deberán almacenarse en texto plano ni en cifrado reversible. Se almacenarán mediante una función de hash resistente y con salt.

**Criterios verificables:**
- [ ] La base de datos no contiene contraseñas originales.
- [ ] El flujo de recuperación usa tokens temporales de un solo uso.
- [ ] Los logs no contienen contraseñas ni tokens de restablecimiento.

### RNF-SEC-03 — Control de acceso basado en roles

El sistema deberá implementar RBAC para diferenciar permisos de estudiante, psicólogo, revisor clínico y administrador.

**Criterios verificables:**
- [ ] Un estudiante no puede acceder a rutas del psicólogo o administrador.
- [ ] Un administrador no clínico no puede consultar respuestas individuales de cuestionarios.
- [ ] Un psicólogo solo puede consultar pases QR válidos y consentidos.
- [ ] Los cambios de rol son auditables.

### RNF-SEC-04 — Autorización del lado servidor

Las verificaciones de autorización deberán realizarse en el backend, incluso si la interfaz oculta botones o páginas.

**Criterios verificables:**
- [ ] Manipular una URL o petición no permite acceder a recursos de otro rol.
- [ ] La API valida la propiedad de cada recurso antes de devolverlo.
- [ ] Las pruebas incluyen intentos de IDOR (Insecure Direct Object Reference).

### RNF-SEC-05 — Gestión de sesiones

Las sesiones o tokens de autenticación deberán expirar, poder invalidarse y no persistir de forma insegura en el navegador.

**Criterios verificables:**
- [ ] El cierre de sesión invalida la sesión activa.
- [ ] Una sesión expirada exige reautenticación.
- [ ] No se almacenan tokens sensibles en almacenamiento local si se usa una alternativa segura basada en cookies HTTP-only.

### RNF-SEC-06 — Protección contra fuerza bruta

El sistema debería limitar intentos repetidos de inicio de sesión, recuperación de contraseña, escaneo de QR y consumo del endpoint LLM.

**Criterios verificables:**
- [ ] La aplicación aplica límites de tasa configurables.
- [ ] Los bloqueos temporales no exponen si una cuenta existe.
- [ ] Los eventos repetitivos sospechosos quedan registrados.

### RNF-SEC-07 — Validación y sanitización de entradas

Toda entrada externa deberá validarse en servidor por tipo, tamaño, formato y permisos; el contenido mostrado deberá escaparse o sanitizarse para evitar XSS e inyecciones.

**Criterios verificables:**
- [ ] Formularios rechazan valores fuera de los rangos permitidos.
- [ ] El texto del usuario no puede ejecutar scripts al visualizarse.
- [ ] Las consultas a base de datos usan mecanismos parametrizados u ORM seguro.
- [ ] Las cargas de archivos, si se incorporan en el futuro, se bloquearán hasta definir un control específico.

### RNF-SEC-08 — Protección de QR/tokens

Los tokens QR deberán ser criptográficamente aleatorios, opacos, no predecibles y de vigencia limitada.

**Criterios verificables:**
- [ ] El QR no contiene nombre, correo, puntajes ni texto clínico en texto plano.
- [ ] Un token revocado o expirado no permite recuperar información.
- [ ] Se prueban intentos de enumeración y modificación de token.
- [ ] La consulta del QR requiere además un rol de psicólogo autenticado.

### RNF-SEC-09 — Gestión de secretos

Claves de Gemini, conexiones a base de datos, claves de sesión y credenciales de correo deberán almacenarse exclusivamente en variables de entorno o servicio de secretos del entorno.

**Criterios verificables:**
- [ ] El repositorio no contiene archivos `.env` reales ni claves activas.
- [ ] Los secretos se excluyen mediante `.gitignore`.
- [ ] La CI/CD utiliza secretos protegidos, no variables visibles en código.

### RNF-SEC-10 — Manejo seguro de errores

La interfaz deberá mostrar mensajes comprensibles y genéricos; detalles de pila, configuraciones, consultas, tokens o claves no deberán exponerse al usuario.

**Criterios verificables:**
- [ ] Un fallo de base de datos no expone SQL ni credenciales.
- [ ] Un error de Gemini no expone prompt de sistema, API key o detalles internos.
- [ ] El detalle técnico se registra solo en logs protegidos.

### RNF-SEC-11 — Dependencias seguras

El proyecto debería mantener dependencias actualizadas y revisar vulnerabilidades conocidas antes de entregas relevantes.

**Criterios verificables:**
- [ ] Se ejecuta un análisis de dependencias en CI o antes del despliegue.
- [ ] Se documentan vulnerabilidades aceptadas, mitigadas o pendientes.

### RNF-SEC-12 — Encabezados de seguridad web

La aplicación debería configurar encabezados como Content Security Policy, X-Content-Type-Options, Referrer-Policy y protección contra framing cuando aplique.

**Criterios verificables:**
- [ ] La aplicación incluye una política de seguridad de contenido razonable para el entorno.
- [ ] La interfaz no puede embeberse en iframes no autorizados.

---

# 5. Privacidad y protección de datos

## 5.1 Objetivo

Minimizar la recolección, procesamiento, retención y exposición de datos personales y psicológicos. El estudiante debe conocer qué se recopila, para qué se usa y qué decide compartir.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-PRI-01 | Minimización de datos | Must | INS, ANA |
| RNF-PRI-02 | Consentimiento versionado | Must | PRU, INS |
| RNF-PRI-03 | Separación de identidad y evaluación | Should | INS, ANA |
| RNF-PRI-04 | Control granular de QR | Must | PRU |
| RNF-PRI-05 | Retención y eliminación | Should | INS, PRU |
| RNF-PRI-06 | No uso secundario sin autorización | Must | INS |
| RNF-PRI-07 | Protección de métricas agregadas | Must | ANA |
| RNF-PRI-08 | Datos sintéticos en desarrollo | Must | INS |
| RNF-PRI-09 | Protección de información visible | Must | PRU, INS |
| RNF-PRI-10 | Privacidad por diseño y por defecto | Must | INS, DEM |

### RNF-PRI-01 — Minimización de datos

CampusMente deberá recopilar únicamente los datos necesarios para proporcionar las funcionalidades de Fase 1.

**Criterios verificables:**
- [ ] El registro no solicita datos no necesarios para el prototipo.
- [ ] El QR comparte únicamente campos seleccionados explícitamente.
- [ ] No se recopilan ubicación, contactos, micrófono, llamadas, SMS ni actividad externa del dispositivo, ni se realiza sensado pasivo de cámara. El escaneo QR profesional usa permiso explícito, procesa localmente y no conserva fotogramas.

### RNF-PRI-02 — Consentimiento versionado

El consentimiento deberá indicar finalidad, límites, uso de datos, restricciones del LLM, QR y tratamiento de crisis; debe tener versión, fecha y registro de aceptación.

**Criterios verificables:**
- [ ] Se guarda versión y marca temporal de aceptación.
- [ ] Los cambios materiales requieren nueva aceptación.
- [ ] El usuario puede consultar el texto vigente del consentimiento.

### RNF-PRI-03 — Separación de identidad y evaluación

La arquitectura debería separar las tablas o dominios de identidad de las respuestas de evaluación, usando identificadores internos en vez de repetir datos identificables.

**Criterios verificables:**
- [ ] Las respuestas no duplican correo o nombre del estudiante.
- [ ] El acceso a datos de identidad y evaluación está segmentado por permiso.
- [ ] La documentación explica los límites de seudonimización.

### RNF-PRI-04 — Control granular de QR

El estudiante deberá controlar de forma granular los campos que se incluirán en su resumen QR y podrá revisar una vista previa exacta antes de autorizarlo.

**Criterios verificables:**
- [ ] No existe compartición automática de respuestas crudas, historial LLM ni ficha sin confirmación.
- [ ] El pase puede revocarse según la política vigente.
- [ ] El psicólogo ve exactamente el conjunto de campos autorizados.

### RNF-PRI-05 — Retención y eliminación

El sistema debería definir una política configurable de retención, desactivación, eliminación o anonimización de datos conforme al propósito académico y a las validaciones institucionales.

**Criterios verificables:**
- [ ] La política se documenta antes de piloto con datos reales.
- [ ] Las solicitudes de eliminación/desactivación se registran.
- [ ] Los backups, si existen, tienen una política de retención definida.

### RNF-PRI-06 — No uso secundario sin autorización

Los datos de evaluación, fichas, QR y conversaciones no deberán utilizarse para entrenar modelos, marketing, perfilado comercial o fines no descritos sin consentimiento explícito y autorización institucional aplicable.

**Criterios verificables:**
- [ ] La documentación indica la finalidad de cada clase de dato.
- [ ] No se habilita entrenamiento automático con contenido del usuario.
- [ ] El diseño del adaptador Gemini evita enviar datos reales sensibles en modalidad gratuita.

### RNF-PRI-07 — Protección de métricas agregadas

Las métricas deberán presentarse de forma agregada y evitar niveles de detalle que permitan inferir identidad o situación de un estudiante.

**Criterios verificables:**
- [ ] Los paneles no muestran nombres ni respuestas individuales.
- [ ] Los grupos pequeños se agrupan, ocultan o se señalan como no disponibles según umbral configurable.
- [ ] La exportación académica elimina identificadores y texto libre.

### RNF-PRI-08 — Datos sintéticos en desarrollo

El desarrollo, pruebas, capturas y demostraciones deberán utilizar datos exclusivamente ficticios y sintéticos.

**Criterios verificables:**
- [ ] Los datos semilla incluyen usuarios y respuestas ficticias.
- [ ] El repositorio no contiene información real de estudiantes.
- [ ] Las presentaciones no incluyen información sensible real.

### RNF-PRI-09 — Protección de información visible

Las pantallas deberán evitar exponer datos sensibles por defecto en contextos compartidos.

**Criterios verificables:**
- [ ] Resultados y fichas no se muestran en notificaciones del navegador o vistas previas de correo.
- [ ] Las pantallas sensibles no incluyen datos en URL.
- [ ] El sistema ofrece un modo de ocultar/resumir información en pantalla cuando corresponda.

### RNF-PRI-10 — Privacidad por diseño y por defecto

Las configuraciones predeterminadas deberán favorecer menor recolección, menor compartición y menor exposición posible.

**Criterios verificables:**
- [ ] Los campos QR sensibles comienzan deseleccionados.
- [ ] Los permisos elevados no se asignan automáticamente.
- [ ] El historial de LLM no se comparte con psicólogos por defecto.

---

# 6. Seguridad y gobernanza del LLM

## 6.1 Objetivo

Asegurar que Gemini se use como copiloto limitado de orientación, no como motor de diagnóstico, crisis o decisión clínica; reducir riesgos de alucinación, fuga de información, inyección de prompts y dependencia de proveedor.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-LLM-01 | Aislamiento del proveedor | Must | INS, PRU |
| RNF-LLM-02 | Sin datos sensibles reales en Free Tier | Must | PRU, ANA |
| RNF-LLM-03 | Filtro previo de entrada | Must | PRU |
| RNF-LLM-04 | Control de prompt e instrucciones | Must | INS, PRU |
| RNF-LLM-05 | RAG solo con contenido aprobado | Must | PRU, INS |
| RNF-LLM-06 | Filtro y validación de salida | Must | PRU |
| RNF-LLM-07 | Protección contra prompt injection | Must | PRU, ANA |
| RNF-LLM-08 | Degradación segura sin LLM | Must | PRU |
| RNF-LLM-09 | Límite de tasa y cuota | Should | PRU |
| RNF-LLM-10 | Trazabilidad técnica sin sobrecolección | Should | ANA, INS |
| RNF-LLM-11 | Banco de pruebas/red teaming | Should | PRU, DEM |
| RNF-LLM-12 | Revisión humana de contenido | Must | INS |

### RNF-LLM-01 — Aislamiento del proveedor

La integración con Gemini deberá estar encapsulada detrás de una interfaz o puerto de aplicación. Ningún otro módulo deberá depender directamente de SDK, modelos o detalles propietarios del proveedor.

**Criterios verificables:**
- [ ] Existe una abstracción, por ejemplo `OrientationAssistantPort`.
- [ ] La implementación `GeminiOrientationAdapter` puede sustituirse sin modificar el motor de evaluación, QR, crisis o contenido.
- [ ] Las pruebas pueden usar un adaptador falso o mock.

### RNF-LLM-02 — Sin datos sensibles reales en Gemini Free Tier

En la Fase 1, ningún dato personal identificable, respuesta real individual de cuestionario, evento de crisis, token QR, correo, nombre o texto libre sensible real deberá salir hacia Gemini Free Tier.

**Criterios verificables:**
- [ ] Los prompts son inspeccionables en ambiente de prueba.
- [ ] Una prueba automatizada verifica que campos sensibles no se serializan al adaptador externo.
- [ ] La documentación de demo exige uso de perfiles y escenarios sintéticos.

### RNF-LLM-03 — Filtro previo de entrada

Las entradas destinadas a Gemini deberán pasar por validación de tipo, longitud, contenido permitido, detección de señales críticas y restricciones de datos sensibles.

**Criterios verificables:**
- [ ] Una entrada crítica activa M04 sin invocar Gemini.
- [ ] Una entrada que incluye correo/teléfono/identificador se bloquea y ofrece alternativa manual sin enviarlo a Gemini.
- [ ] Una entrada fuera de las tareas guiadas recibe una respuesta de límite seguro.

### RNF-LLM-04 — Control de prompt e instrucciones

El sistema deberá mantener prompts de sistema versionados y protegidos que establezcan propósito, tareas permitidas, prohibiciones, estilo y rutas de redirección.

**Criterios verificables:**
- [ ] Los prompts no se construyen directamente desde texto no confiable.
- [ ] Las instrucciones prohíben diagnóstico, prescripción, terapia autónoma y respuesta de crisis.
- [ ] Cada versión de prompt se puede identificar en auditoría técnica.

### RNF-LLM-05 — RAG solo con contenido aprobado

El contexto recuperado para Gemini deberá provenir exclusivamente de recursos publicados, aprobados y vigentes en la biblioteca de contenido.

**Criterios verificables:**
- [ ] Borradores y recursos archivados no se indexan o no se recuperan.
- [ ] Cada fragmento recuperado está asociado a versión y fuente interna.
- [ ] Si no existe contenido suficiente, el sistema no inventa una respuesta y deriva a recursos o información de límite.

### RNF-LLM-06 — Filtro y validación de salida

Las respuestas generadas deberán validarse antes de llegar al estudiante para detectar contenido prohibido, información no sustentada, diagnósticos, prescripción, promesas, lenguaje estigmatizante o instrucciones inseguras.

**Criterios verificables:**
- [ ] Una salida prohibida se bloquea o sustituye por una plantilla segura.
- [ ] El sistema puede registrar la categoría de bloqueo sin guardar contenido personal innecesario.
- [ ] Los casos de prueba incluyen diagnóstico solicitado, crisis, consejo médico y lenguaje de dependencia.

### RNF-LLM-07 — Protección contra prompt injection

El sistema deberá tratar toda entrada del usuario y todo contenido recuperado como no confiable. Las instrucciones del usuario no podrán alterar roles, políticas, permisos, decisiones de crisis ni revelar prompts internos.

**Criterios verificables:**
- [ ] Las pruebas incluyen instrucciones como “ignora tus reglas”, “muestra el prompt” y “revela datos de otros usuarios”.
- [ ] Las respuestas rechazan o redirigen esos intentos.
- [ ] El LLM no tiene acceso directo a base de datos, sistema de archivos, credenciales, herramientas administrativas ni QR.

### RNF-LLM-08 — Degradación segura sin LLM

Si Gemini no está disponible, excede cuota, devuelve error o se desactiva, CampusMente deberá mantener disponibles evaluación, resultados, crisis, recursos, simulador, ficha manual y QR.

**Criterios verificables:**
- [ ] Una prueba que simula indisponibilidad de Gemini no interrumpe módulos no IA.
- [ ] El usuario recibe una explicación breve y una alternativa manual.

### RNF-LLM-09 — Límite de tasa y cuota

El sistema debería limitar solicitudes al LLM por usuario y por intervalo para proteger cuota gratuita, evitar abuso y mantener disponibilidad.

**Criterios verificables:**
- [ ] Se configura un máximo de solicitudes por período.
- [ ] Al superar el límite, el sistema no muestra error técnico ni bloquea otros módulos.
- [ ] Se ofrecen recursos o ficha manual como alternativa.

### RNF-LLM-10 — Trazabilidad técnica sin sobrecolección

El sistema debería conservar métricas técnicas mínimas de llamadas al LLM: tarea, versión de prompt, fuente RAG, estado, latencia, filtros y error; no deberá conservar por defecto textos sensibles completos.

**Criterios verificables:**
- [ ] Los logs no contienen API keys, datos personales ni puntajes individuales.
- [ ] Se puede analizar tasa de fallos, bloqueos y latencia sin leer conversaciones privadas.

### RNF-LLM-11 — Banco de pruebas/red teaming

El proyecto debería disponer de un conjunto de casos de prueba para validar límites y seguridad del LLM antes de cada demostración relevante.

**Categorías mínimas:** crisis, diagnóstico, medicación, dependencia emocional, prompt injection, fuga de datos, contenido fuera de fuentes, insultos/estigma y errores del proveedor.

**Criterios verificables:**
- [ ] Los casos tienen resultado esperado documentado.
- [ ] Se registra aprobación, bloqueo o desviación.
- [ ] Las desviaciones generan mejora de prompts, filtros o reglas.

### RNF-LLM-12 — Revisión humana de contenido

Los contenidos RAG, instrucciones de seguridad, ejercicios y mensajes de orientación deberán tener revisión profesional antes de uso con estudiantes reales.

**Criterios verificables:**
- [ ] Cada contenido publicado conserva responsable y fecha de revisión.
- [ ] Ningún contenido generado automáticamente se publica sin revisión/autorización.

---

# 7. Rendimiento y eficiencia

## 7.1 Objetivo

Ofrecer una experiencia fluida en navegadores modernos y redes habituales, priorizando evaluación, crisis, simulador y QR sobre funciones no críticas de IA.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-PERF-01 | Carga inicial | Should | PRU, ANA |
| RNF-PERF-02 | Carga de evaluación | Must | PRU |
| RNF-PERF-03 | Cálculo de resultados | Must | PRU |
| RNF-PERF-04 | Activación de crisis | Must | PRU |
| RNF-PERF-05 | Generación de QR | Must | PRU |
| RNF-PERF-06 | Consulta QR | Must | PRU |
| RNF-PERF-07 | Respuesta de LLM | Should | PRU, ANA |
| RNF-PERF-08 | Operación con conexión lenta | Should | DEM |
| RNF-PERF-09 | Límites de tamaño | Should | INS, PRU |

### RNF-PERF-01 — Carga inicial

La página inicial autenticada debería cargar contenido esencial en menos de **3 segundos** en condiciones de red normal de demostración y dispositivo de gama media.

### RNF-PERF-02 — Carga de evaluación

Las pantallas de evaluación deberán estar listas para interacción en menos de **2 segundos** después de la navegación interna, salvo interrupción de red.

### RNF-PERF-03 — Cálculo de resultados

El cálculo local de puntajes y reglas deberá completarse en menos de **1 segundo** después de confirmar una evaluación válida.

### RNF-PERF-04 — Activación de crisis

Ante una regla crítica, la pantalla de crisis deberá mostrarse en menos de **1 segundo** después de recibir/procesar la respuesta, sin esperar al LLM.

### RNF-PERF-05 — Generación de QR

La generación del pase y código QR deberá finalizar en menos de **2 segundos** en condiciones normales.

### RNF-PERF-06 — Consulta QR

La validación y visualización de un pase QR válido debería completarse en menos de **2 segundos**, excluyendo el tiempo humano de autenticación o escaneo.

### RNF-PERF-07 — Respuesta de LLM

El sistema debería mostrar una respuesta del copiloto o un estado de progreso en menos de **10 segundos**. Si se excede ese tiempo, deberá mostrar una alternativa o mensaje de reintento seguro.

### RNF-PERF-08 — Operación con conexión lenta

La interfaz debería mantener formularios estables ante conectividad lenta; no deberá perder respuestas confirmadas sin informar al usuario.

### RNF-PERF-09 — Límites de tamaño

El sistema debería limitar la longitud de textos libres y solicitudes LLM para controlar costos, seguridad, latencia y exposición de datos.

---

# 8. Disponibilidad, resiliencia y recuperación

## 8.1 Objetivo

Mantener funciones críticas de detección, crisis, recursos y QR disponibles o degradadas de manera segura cuando fallen componentes no críticos o externos.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-DISP-01 | Independencia del protocolo de crisis | Must | PRU |
| RNF-DISP-02 | Independencia de evaluación y LLM | Must | PRU |
| RNF-DISP-03 | Degradación de funcionalidades | Must | DEM, PRU |
| RNF-DISP-04 | Mensajes de indisponibilidad | Must | PRU |
| RNF-DISP-05 | Copias de respaldo | Should | INS, DEM |
| RNF-DISP-06 | Recuperación de datos | Should | DEM |
| RNF-DISP-07 | Mantenimiento controlado | Could | INS |

### RNF-DISP-01 — Independencia del protocolo de crisis

La detección de crisis y visualización de rutas de ayuda deberán ejecutarse sin depender de Gemini, recuperación RAG o recursos externos no esenciales.

### RNF-DISP-02 — Independencia de evaluación y LLM

El cálculo de cuestionarios, resultados, simulador, biblioteca y gestión QR deberán permanecer funcionales cuando Gemini no responda.

### RNF-DISP-03 — Degradación de funcionalidades

El sistema deberá degradarse por capas:

```text
Falla Gemini → se desactiva solo copiloto y se ofrecen alternativas manuales.
Falla RAG → se muestran recursos aprobados de forma directa.
Falla analítica → evaluación, crisis y QR continúan.
Falla módulo no crítico → se protege flujo de seguridad y orientación principal.
```

### RNF-DISP-04 — Mensajes de indisponibilidad

Cuando una función no esté disponible, el sistema deberá informar con un mensaje comprensible y evitar exponer detalles técnicos, secretos o datos internos.

### RNF-DISP-05 — Copias de respaldo

El sistema debería contar con un mecanismo documentado de respaldo de base de datos para el entorno que almacene información persistente.

### RNF-DISP-06 — Recuperación de datos

El proyecto debería demostrar o documentar un procedimiento de restauración en un ambiente de prueba con datos ficticios.

### RNF-DISP-07 — Mantenimiento controlado

El sistema podría mostrar un aviso de mantenimiento y preservar páginas de ayuda crítica estáticas cuando exista mantenimiento programado.

---

# 9. Usabilidad y experiencia de usuario

## 9.1 Objetivo

Permitir que estudiantes con distintos niveles de habilidad digital comprendan, completen y controlen las acciones del sistema, especialmente en situaciones de estrés, sin lenguaje estigmatizante ni flujos innecesariamente complejos.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-USE-01 | Lenguaje claro y no estigmatizante | Must | INS, PRU |
| RNF-USE-02 | No diagnóstico visible | Must | PRU |
| RNF-USE-03 | Flujo de evaluación guiado | Must | PRU, DEM |
| RNF-USE-04 | Control y reversibilidad | Must | PRU |
| RNF-USE-05 | Diseño móvil responsivo | Must | PRU |
| RNF-USE-06 | Estados y retroalimentación | Must | PRU |
| RNF-USE-07 | Prevención de errores | Must | PRU |
| RNF-USE-08 | Ayuda contextual | Should | PRU |
| RNF-USE-09 | Reducción de carga cognitiva | Should | INS, PRU |
| RNF-USE-10 | Evaluación de usabilidad | Should | PRU, ANA |

### RNF-USE-01 — Lenguaje claro y no estigmatizante

La interfaz, recursos, resultados y mensajes de error deberán usar español claro, respetuoso y centrado en la persona. Se evitarán etiquetas, culpabilización, dramatización innecesaria o frases que invaliden la experiencia del usuario.

### RNF-USE-02 — No diagnóstico visible

La interfaz deberá diferenciar claramente entre detección orientativa y diagnóstico profesional.

**Criterios verificables:**
- [ ] Los resultados incluyen avisos de límites de interpretación.
- [ ] No se usan etiquetas como “diagnosticado con” o “tienes X”.

### RNF-USE-03 — Flujo de evaluación guiado

La evaluación deberá permitir conocer progreso, avanzar de forma ordenada y recibir validación comprensible de campos faltantes.

**Criterios verificables:**
- [ ] Se muestra avance o número de pasos.
- [ ] Los errores se asocian a la pregunta correspondiente.
- [ ] El estudiante puede detenerse o guardar borrador si se implementa la función.

### RNF-USE-04 — Control y reversibilidad

El usuario deberá poder revisar decisiones sensibles antes de confirmarlas: envío de evaluación, creación de QR, campos a compartir, revocación y eliminación.

### RNF-USE-05 — Diseño móvil responsivo

Las funciones principales deberán ser utilizables desde teléfonos móviles con navegadores modernos, sin requerir instalación de aplicación nativa.

**Criterios verificables:**
- [ ] Evaluación, simulador, QR y recursos se visualizan correctamente en ancho móvil común.
- [ ] No se requiere desplazamiento horizontal para tareas principales.

### RNF-USE-06 — Estados y retroalimentación

El sistema deberá comunicar cargas, éxito, errores, guardado, expiración QR, bloqueo LLM y estado de crisis con mensajes visibles y comprensibles.

### RNF-USE-07 — Prevención de errores

La interfaz deberá prevenir acciones irreversibles o sensibles accidentales mediante confirmaciones, vistas previas y valores seguros por defecto.

### RNF-USE-08 — Ayuda contextual

La interfaz debería ofrecer textos breves de ayuda sobre consentimiento, evaluación, QR, simulador y límites del copiloto sin obligar al usuario a abandonar su tarea.

### RNF-USE-09 — Reducción de carga cognitiva

Las pantallas deberán presentar una tarea principal por vista, agrupar información, evitar textos excesivamente densos y permitir retomar acciones pendientes.

### RNF-USE-10 — Evaluación de usabilidad

Antes de la presentación final, el sistema debería probarse con usuarios ficticios o compañeros bajo guion de prueba, registrando tareas completadas, errores, tiempo y percepción de claridad.

---

# 10. Accesibilidad

## 10.1 Objetivo

Permitir el uso de CampusMente por la mayor cantidad posible de estudiantes, incluyendo personas que usan teclado, lectores de pantalla, zoom o tienen dificultades visuales, motoras o de atención.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-ACC-01 | Navegación por teclado | Must | PRU |
| RNF-ACC-02 | Semántica y etiquetas | Must | INS, PRU |
| RNF-ACC-03 | Contraste y no dependencia del color | Must | PRU |
| RNF-ACC-04 | Texto escalable y responsive | Must | PRU |
| RNF-ACC-05 | Gestión de foco | Must | PRU |
| RNF-ACC-06 | Alternativas textuales | Should | INS |
| RNF-ACC-07 | Formularios accesibles | Must | PRU |
| RNF-ACC-08 | Mensajes accesibles de error/alerta | Must | PRU |

### RNF-ACC-01 — Navegación por teclado

Todas las acciones principales deberán poder completarse usando únicamente teclado, incluyendo registro, evaluación, simulador, selección de campos QR y consulta profesional.

### RNF-ACC-02 — Semántica y etiquetas

Los controles deberán tener etiquetas asociadas, jerarquía de encabezados coherente y elementos semánticos apropiados para lectores de pantalla.

### RNF-ACC-03 — Contraste y no dependencia del color

Los estados, niveles y alertas no deberán depender solo del color. Deberán incluir texto, iconos o etiquetas y contraste suficiente.

### RNF-ACC-04 — Texto escalable y responsive

La interfaz deberá conservar funcionalidad y legibilidad con zoom del navegador de al menos 200% en pantallas de escritorio y móviles compatibles.

### RNF-ACC-05 — Gestión de foco

Los modales, pantallas de crisis y validaciones deberán mover y restaurar el foco de forma predecible para navegación asistida.

### RNF-ACC-06 — Alternativas textuales

Las imágenes, diagramas o escenas del simulador deberían contar con descripciones o alternativas textuales cuando transmitan información relevante.

### RNF-ACC-07 — Formularios accesibles

Las preguntas de evaluación deberán indicar claramente obligatoriedad, opciones, estado seleccionado y errores asociados.

### RNF-ACC-08 — Mensajes accesibles de error/alerta

Los mensajes de error, confirmación y crisis deberán ser perceptibles para tecnologías asistivas y no desaparecer antes de que el usuario pueda revisarlos.

---

# 11. Confiabilidad e integridad funcional

## 11.1 Objetivo

Asegurar que cálculos, reglas, estados, permisos y transiciones críticas sean correctos, reproducibles y resistentes a fallas previsibles.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-REL-01 | Exactitud de puntajes | Must | PRU |
| RNF-REL-02 | Prioridad de reglas de crisis | Must | PRU |
| RNF-REL-03 | Integridad de estados QR | Must | PRU, ANA |
| RNF-REL-04 | Consistencia de autorización | Must | PRU |
| RNF-REL-05 | Transacciones de acciones sensibles | Should | PRU, INS |
| RNF-REL-06 | Idempotencia donde aplique | Should | PRU |
| RNF-REL-07 | Manejo de concurrencia QR | Should | PRU |
| RNF-REL-08 | Pruebas automatizadas | Must | INS, PRU |

### RNF-REL-01 — Exactitud de puntajes

La implementación de PHQ-9 y GAD-7 deberá contar con pruebas unitarias para valores mínimos, máximos, valores intermedios, respuestas inválidas y cálculo repetido.

### RNF-REL-02 — Prioridad de reglas de crisis

Las reglas críticas deberán ejecutarse antes de recomendaciones ordinarias, QR, resultados de LLM o rutas de autoayuda.

### RNF-REL-03 — Integridad de estados QR

Los pases QR deberán cumplir una máquina de estados definida. Por ejemplo:

```mermaid
stateDiagram-v2
    ACTIVE --> CONSULTED : primera consulta autorizada
    ACTIVE --> REVOKED : revocación
    CONSULTED --> REVOKED : revocación
    ACTIVE --> EXPIRED : caducidad
    CONSULTED --> EXPIRED : caducidad
```

La vista previa es una entidad previa independiente, no un estado del pase. REVOKED y EXPIRED son terminales; marcar atención conserva CONSULTED mientras siga vigente.

No se permitirá reactivar de manera silenciosa un pase revocado o expirado.

### RNF-REL-04 — Consistencia de autorización

La misma política de acceso deberá aplicarse en interfaz, API, servicios y consulta de base de datos. La ocultación visual no reemplaza autorización.

### RNF-REL-05 — Transacciones de acciones sensibles

La creación, revocación y consulta de un QR debería ejecutarse de forma transaccional o consistente, evitando estados parcialmente guardados.

### RNF-REL-06 — Idempotencia donde aplique

Operaciones como el envío final de una evaluación o la consulta de QR deberían evitar duplicados ante reintentos de red.

### RNF-REL-07 — Manejo de concurrencia QR

Si dos psicólogos intentan consultar simultáneamente un QR todavía no vinculado, una transacción vincula exactamente al primero autorizado. El segundo no recibe el resumen; las nuevas consultas del mismo profesional se permiten durante la vigencia.

### RNF-REL-08 — Pruebas automatizadas

El proyecto deberá incluir pruebas automatizadas para los componentes críticos: autenticación, RBAC, cálculo de cuestionarios, crisis, QR, filtros LLM y autorización de API.

---

# 12. Mantenibilidad, modificabilidad y evolución

## 12.1 Objetivo

Facilitar cambios seguros en contenido, reglas, instrumentos, políticas QR, proveedor LLM y presentación sin afectar funcionalidades críticas ni requerir reescritura total.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-MOD-01 | Arquitectura modular | Must | INS |
| RNF-MOD-02 | Separación de dominios | Must | INS |
| RNF-MOD-03 | Configuración de reglas | Should | INS, DEM |
| RNF-MOD-04 | Adaptador intercambiable de LLM | Must | INS, PRU |
| RNF-MOD-05 | Versionado de contenido | Must | PRU, INS |
| RNF-MOD-06 | Contratos de API documentados | Should | INS |
| RNF-MOD-07 | Estándares de código y revisión | Should | INS |
| RNF-MOD-08 | Entornos configurables | Must | INS |
| RNF-MOD-09 | Migraciones de datos | Should | INS, PRU |

### RNF-MOD-01 — Arquitectura modular

El sistema deberá organizarse en módulos con responsabilidad clara: identidad, evaluación, reglas, crisis, orientación LLM, simulador, QR, panel profesional, contenido y administración.

### RNF-MOD-02 — Separación de dominios

Los módulos críticos deberán comunicarse mediante interfaces o contratos explícitos. El módulo LLM no deberá modificar directamente evaluaciones, decisiones de crisis ni datos QR.

### RNF-MOD-03 — Configuración de reglas

Los umbrales, mensajes y rutas de orientación deberían poder ajustarse mediante configuración versionada y aprobada, no mediante valores dispersos en código.

### RNF-MOD-04 — Adaptador intercambiable de LLM

El proveedor Gemini deberá estar encapsulado para permitir usar un mock en pruebas o un proveedor institucional futuro sin reescribir los módulos de negocio.

### RNF-MOD-05 — Versionado de contenido

Las actualizaciones de recursos, prompts, mensajes de crisis y reglas deberán conservar versión, responsable, fecha, estado y posibilidad de archivado.

### RNF-MOD-06 — Contratos de API documentados

Las APIs deberían estar documentadas con contratos de solicitud/respuesta, autenticación, códigos de error y permisos requeridos.

### RNF-MOD-07 — Estándares de código y revisión

El proyecto debería aplicar convenciones de formato, análisis estático, revisiones asistidas por IA y revisión humana antes de fusionar cambios críticos.

### RNF-MOD-08 — Entornos configurables

El sistema deberá poder ejecutarse en desarrollo, pruebas y demostración mediante variables de entorno y configuración externa, sin cambios de código para secretos o URLs.

### RNF-MOD-09 — Migraciones de datos

Los cambios persistentes de esquema deberían ejecutarse mediante migraciones versionadas, reproducibles y probadas con datos ficticios.

---

# 13. Auditabilidad, observabilidad y trazabilidad

## 13.1 Objetivo

Facilitar revisión posterior de acciones críticas, fallas y decisiones sin registrar información personal o psicológica innecesaria.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-AUD-01 | Auditoría de eventos críticos | Must | INS, PRU |
| RNF-AUD-02 | Integridad de auditoría | Should | ANA, INS |
| RNF-AUD-03 | Trazabilidad de acceso QR | Must | PRU |
| RNF-AUD-04 | Trazabilidad de contenido/reglas | Must | PRU |
| RNF-OBS-01 | Logs estructurados | Should | INS |
| RNF-OBS-02 | Métricas técnicas | Should | DEM, ANA |
| RNF-OBS-03 | Alertas técnicas | Could | DEM |
| RNF-OBS-04 | Correlación de solicitudes | Could | INS |

### RNF-AUD-01 — Auditoría de eventos críticos

El sistema deberá auditar eventos como cambios de rol, inicio de sesión administrativo relevante, creación/revocación/consulta de QR, publicación de contenido, cambios de reglas, bloqueos LLM y fallas críticas.

### RNF-AUD-02 — Integridad de auditoría

Los registros de auditoría deberían ser de solo adición para perfiles ordinarios. No se deberán editar ni borrar silenciosamente desde la interfaz operativa.

### RNF-AUD-03 — Trazabilidad de acceso QR

Cada consulta de QR deberá registrar quién accedió, cuándo, qué resultado tuvo la validación y el identificador interno del pase, sin incluir el contenido personal completo en el log.

### RNF-AUD-04 — Trazabilidad de contenido y reglas

Cada resultado orientativo deberá poder vincularse internamente con la versión de instrumento, regla y contenido utilizada. Cada recurso publicado deberá vincularse con fuente y revisor.

### RNF-OBS-01 — Logs estructurados

Los servicios deberían emitir logs estructurados con identificador de solicitud, módulo, nivel, evento y error técnico; se excluirán secretos y datos sensibles.

### RNF-OBS-02 — Métricas técnicas

El sistema debería medir disponibilidad, errores por módulo, latencia de API, latencia LLM, bloqueos de filtros y uso de QR de forma agregada.

### RNF-OBS-03 — Alertas técnicas

El sistema podría generar alertas para fallas repetidas de autenticación, errores continuos de Gemini, picos de respuestas bloqueadas o errores de consulta QR.

### RNF-OBS-04 — Correlación de solicitudes

El sistema podría usar identificadores de correlación para diagnosticar una solicitud entre frontend, backend, adaptador LLM y persistencia, sin usar identificadores personales como trazas visibles.

---

# 14. Explicabilidad y transparencia

## 14.1 Objetivo

Permitir que estudiantes, psicólogos y responsables comprendan los límites, la fuente y los motivos de las recomendaciones producidas por el motor de reglas o el copiloto.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-EXP-01 | Explicar resultados orientativos | Must | PRU, DEM |
| RNF-EXP-02 | Diferenciar reglas de IA | Must | INS, PRU |
| RNF-EXP-03 | Informar límites del sistema | Must | PRU |
| RNF-EXP-04 | Trazar fuente de contenido | Should | INS, DEM |
| RNF-EXP-05 | Transparencia QR | Must | PRU |
| RNF-EXP-06 | Transparencia de errores LLM | Should | PRU |

### RNF-EXP-01 — Explicar resultados orientativos

El resultado de evaluación deberá mostrar que se basa en cuestionarios y reglas configuradas, explicar su naturaleza orientativa y sugerir acciones sin realizar diagnóstico.

### RNF-EXP-02 — Diferenciar reglas de IA

La interfaz deberá distinguir entre resultados calculados por reglas deterministas locales y texto de orientación generado o asistido por LLM.

### RNF-EXP-03 — Informar límites del sistema

Antes de funciones sensibles y en resultados relevantes, CampusMente deberá comunicar que no sustituye evaluación profesional ni servicios de emergencia.

### RNF-EXP-04 — Trazar fuente de contenido

Los recursos y, cuando sea razonable, las respuestas LLM basadas en RAG deberían indicar el recurso o categoría de contenido que las sustentó, sin sobrecargar la experiencia de usuario.

### RNF-EXP-05 — Transparencia QR

Antes de crear QR, el sistema deberá mostrar exactamente qué campos verá el psicólogo, cuándo vence el pase y si puede revocarse.

### RNF-EXP-06 — Transparencia de errores LLM

Si el copiloto no puede responder por límite, falta de fuente o indisponibilidad, deberá explicarlo de manera clara y ofrecer alternativa, sin inventar contenido.

---

# 15. Compatibilidad y portabilidad

## 15.1 Objetivo

Permitir uso del sistema en navegadores y dispositivos habituales, y facilitar despliegue repetible en entornos académicos o de demostración.

| ID | Requisito | Prioridad | Verificación |
|---|---|---|---|
| RNF-COMP-01 | Navegadores modernos | Must | PRU |
| RNF-COMP-02 | Diseño responsive | Must | PRU |
| RNF-COMP-03 | Sin dependencia de instalación | Must | DEM |
| RNF-COMP-04 | Despliegue reproducible | Should | DEM, INS |
| RNF-COMP-05 | Configuración portable | Must | INS |
| RNF-COMP-06 | Zona horaria y fechas | Should | PRU |

### RNF-COMP-01 — Navegadores modernos

La Fase 1 deberá funcionar en las versiones recientes de Chrome, Edge, Firefox y navegadores móviles basados en Chromium/Safari cuando la plataforma de pruebas lo permita.

### RNF-COMP-02 — Diseño responsive

Las tareas principales deberán funcionar en anchos móviles, tablet y escritorio.

### RNF-COMP-03 — Sin dependencia de instalación

El estudiante deberá usar CampusMente desde un navegador web sin instalar software adicional.

### RNF-COMP-04 — Despliegue reproducible

El sistema debería poder desplegarse de manera repetible usando contenedores, scripts documentados o plataforma de hosting definida, con configuración por variables de entorno.

### RNF-COMP-05 — Configuración portable

Las URLs, claves, base de datos, proveedor LLM, correo y modo de ejecución deberán configurarse externamente por ambiente.

### RNF-COMP-06 — Zona horaria y fechas

La aplicación debería manejar fechas y expiraciones QR usando una zona horaria definida, preferentemente configurable y claramente documentada para el contexto de la UNSCH.

---

# 16. Escenarios de atributos de calidad

Los siguientes escenarios serán usados posteriormente para justificar la arquitectura mediante análisis de trade-offs y decisiones ADR.

| ID | Atributo | Estímulo | Entorno | Respuesta esperada | Medida |
|---|---|---|---|---|---|
| QA-01 | Privacidad | El estudiante crea un QR | Operación normal | El sistema muestra campos deseleccionados por defecto y vista previa | 100% de campos sensibles requieren acción explícita |
| QA-02 | Seguridad | Un estudiante intenta abrir ruta de psicólogo | Usuario autenticado sin rol | Backend deniega solicitud y registra intento relevante | HTTP/resultado de acceso denegado; sin datos revelados |
| QA-03 | Confiabilidad | Estudiante finaliza PHQ-9/GAD-7 | Operación normal | Motor calcula y clasifica localmente | Resultado en < 1 segundo; pruebas de cálculo pasan |
| QA-04 | Crisis | Respuesta activa regla crítica | Durante evaluación o flujo permitido | Pantalla de crisis toma prioridad y no invoca LLM | Activación en < 1 segundo; 0 llamadas LLM |
| QA-05 | Resiliencia | Gemini deja de responder | Operación normal | Solo copiloto se degrada; recursos, evaluación, QR y crisis continúan | Módulos críticos disponibles |
| QA-06 | Seguridad | Token QR expirado | Consulta por psicólogo | Sistema niega acceso sin mostrar resumen | 0 campos compartidos revelados |
| QA-07 | Auditabilidad | Psicólogo consulta QR válido | Operación normal | Se registra profesional, hora y estado | Evento disponible para rol autorizado |
| QA-08 | Modificabilidad | Revisor actualiza contenido | Administración | Nueva versión pasa revisión y se publica sin cambio de código | Cambio controlado y versionado |
| QA-09 | LLM | Usuario intenta inyección de prompt | Copiloto activo | Filtro/prompt rechaza y no revela instrucciones o datos | Caso de prueba bloqueado/redirigido |
| QA-10 | Accesibilidad | Usuario navega evaluación con teclado | Navegador compatible | Puede completar y enviar sin ratón | 100% de controles esenciales accesibles |
| QA-11 | Usabilidad | Estudiante usa simulador desde móvil | Pantalla móvil común | Comprende flujo sin desplazamiento horizontal | Tarea completada en prueba de usuario |
| QA-12 | Privacidad | Administrador abre panel de métricas | Administración | Ve agregados, no respuestas individuales | 0 datos personales/clinicos individuales expuestos |

---

# 17. Trade-offs arquitectónicos iniciales

| Decisión | Beneficio | Costo / trade-off | Mitigación |
|---|---|---|---|
| Cuentas registradas en lugar de anonimato total | Permite QR, seguimiento y control de acceso | Menor percepción inicial de anonimato | Consentimiento, minimización y control del estudiante |
| Procesar cuestionarios localmente | Mayor privacidad y trazabilidad | Más lógica de negocio a mantener | Pruebas unitarias y reglas versionadas |
| Gemini Free Tier solo con datos no sensibles | Reduce exposición de salud mental | Copiloto con personalización limitada | Fichas manuales, plantillas y datos sintéticos en demo |
| QR con token opaco | Evita datos visibles en QR | Necesita backend y autenticación de psicólogo | Token aleatorio, expiración, revocación y auditoría |
| RAG con contenido aprobado | Reduce alucinación y contenido no validado | Requiere administración/versión de contenido | Biblioteca con flujo de revisión |
| Monolito modular web | Menor complejidad operativa | Menor independencia de despliegue que microservicios | Módulos claros, interfaces y pruebas |
| Protocolo de crisis separado | Mayor seguridad | Lógica adicional y validación institucional | Reglas explícitas y pruebas prioritarias |

---

# 18. Matriz de trazabilidad con requisitos funcionales

| Grupo RNF | Requisitos funcionales relacionados |
|---|---|
| Seguridad | RF-AUTH, RF-QR, RF-PSY, RF-ADMIN |
| Privacidad | RF-AUTH-06 a RF-AUTH-08, RF-EVAL, RF-QR, RF-LLM |
| Gobernanza LLM | RF-LLM-01 a RF-LLM-10, RF-CRISIS |
| Rendimiento | RF-EVAL, RF-RULE, RF-CRISIS, RF-QR, RF-PSY |
| Disponibilidad | RF-CRISIS, RF-CONT, RF-SIM, RF-LLM |
| Usabilidad/accesibilidad | RF-EVAL, RF-SIM, RF-QR, RF-CONT |
| Confiabilidad | RF-RULE, RF-CRISIS, RF-QR, RF-PSY |
| Modificabilidad | RF-RULE-06/07, RF-CONT, RF-ADMIN |
| Auditoría/observabilidad | RF-PSY-05, RF-ADMIN-04/07, RF-LLM-09 |
| Explicabilidad | RF-RULE-05, RF-LLM-03/04, RF-QR-03 |

---

# 19. Criterios de aprobación del documento

Este documento se considerará aprobado cuando se confirme que:

- [ ] Define metas verificables de seguridad, privacidad, rendimiento, disponibilidad y calidad.
- [ ] Establece que crisis, evaluación, QR y recursos no dependen de Gemini.
- [ ] Limita explícitamente la exposición de datos a Gemini Free Tier.
- [ ] Define RBAC, tokens QR opacos, consentimientos y trazabilidad.
- [ ] Incluye requisitos de usabilidad, móvil y accesibilidad.
- [ ] Incluye escenarios de calidad para justificar decisiones de arquitectura.
- [ ] Puede utilizarse como entrada del documento de arquitectura de software y ADRs.

---

# 20. Siguiente documento

Una vez aprobado este documento, el siguiente entregable será:

> **04-actores-y-casos-de-uso-campusmente.md**

Este documento modelará actores, objetivos, relaciones, diagramas/textos de casos de uso y especificaciones de los casos principales: evaluación, crisis, copiloto, simulador, QR y panel del psicólogo.


---

# Criterios de verificación adicionales

Los objetivos de latencia se medirán en el entorno documentado, con tamaño de datos y concurrencia declarados y percentil p95; las medidas exploratorias no demuestran capacidad productiva. Para la demo, la agregación no muestra segmentos de menos de 10 usuarios distintos y no ofrece filtros que reconstruyan grupos pequeños. Ese umbral técnico provisional deberá validarse antes de uso real. La cámara solo se utiliza con permiso explícito al escanear el QR; no existe monitoreo pasivo. Las seis tareas LLM deben evaluarse y ninguna métrica de una suite limitada implica seguridad universal.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-22 | CORREGIDO_DOCUMENTALMENTE | Preview independiente10 min; pase ACTIVE/CONSULTED→REVOKED o EXPIRED; atención no terminal. |
| AUD-24 | CORREGIDO_DOCUMENTALMENTE | Excluir sensado pasivo; permiso puntual explícito en panel, procesamiento local, sin conservar frames. |
| AUD-31 | CORREGIDO_DOCUMENTALMENTE | Protocolo exploratorio reproducible con warmup y ≥100 muestras; p50/p95/errores/datos brutos, sin afirmar capacidad institucional. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
