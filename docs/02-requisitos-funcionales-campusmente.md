# CampusMente
## Requisitos funcionales del sistema

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Requisitos funcionales |
| **Código** | 02-RF-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Línea base propuesta para diseño y arquitectura |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Primera especificación funcional detallada de CampusMente |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 5171–6377; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito del documento

Este documento especifica los requisitos funcionales de **CampusMente**, sistema web de detección temprana y orientación psicológica universitaria para estudiantes de la Universidad Nacional de San Cristóbal de Huamanga (UNSCH).

Los requisitos de este documento se derivan de `01-vision-y-definicion-campusmente.md`. Definen lo que el sistema debe hacer en su **Fase 1**, sin establecer todavía decisiones detalladas de implementación. Los requisitos no funcionales, arquitectura, modelo de datos, API y pruebas serán definidos en documentos posteriores.

> **Límite clínico obligatorio:** CampusMente identifica señales orientativas; no emite diagnósticos, no prescribe tratamiento, no reemplaza al psicólogo y no modifica el proceso presencial institucional de registro manual, enfermería/triaje y atención psicológica.

---

# 2. Convenciones y prioridades

## 2.1 Formato de identificador

Cada requisito usa la nomenclatura:

```text
RF-[MÓDULO]-[NÚMERO]
```

Ejemplo: `RF-AUTH-01` representa el primer requisito funcional del módulo de identidad y acceso.

## 2.2 Prioridad MoSCoW

| Prioridad | Significado | Aplicación en CampusMente |
|---|---|---|
| **Must** | Obligatorio para que la Fase 1 sea funcional y segura | Sin este requisito el sistema no debe considerarse demostrable. |
| **Should** | Se construye después de cerrar las dependencias del núcleo | Incluido en la entrega completa de Fase 1. |
| **Could** | Última etapa de construcción | Incluido en la entrega completa de Fase 1. |
| **Won't** | Fuera de alcance de la Fase 1 | Se documenta para evitar confusión y cambios no controlados. |

## 2.3 Estados generales

| Elemento | Estados principales |
|---|---|
| Cuenta | Pendiente de verificación, activa, suspendida, eliminada o desactivada |
| Evaluación | Borrador, completada, procesada o eliminada |
| Pase QR | Activo, consultado, revocado o expirado; preview/borrador de ficha separados |
| Contenido | Borrador, en revisión, aprobado, publicado o archivado |
| Conversación LLM | Activa, finalizada, bloqueada por seguridad o eliminada según política |

---

# 3. Actores y permisos funcionales

| Actor | Descripción | Acciones principales |
|---|---|---|
| **Estudiante registrado** | Usuario que crea una cuenta con correo electrónico válido. | Evaluarse, ver resultados, consultar recursos, usar simulador, usar copiloto permitido, crear/gestionar QR. |
| **Psicólogo autorizado** | Profesional habilitado para utilizar el panel profesional. | Consultar resúmenes QR consentidos, marcar consulta y administrar contenido si posee permiso. |
| **Revisor clínico** | Psicólogo o profesional autorizado para validar material. | Revisar reglas configurables, recursos, mensajes de crisis y contenido LLM. |
| **Administrador** | Responsable técnico/operativo con acceso limitado por rol. | Gestionar cuentas, roles, auditoría, métricas agregadas y configuración no clínica. |
| **Sistema** | Componentes internos de CampusMente. | Procesar reglas, evaluar QR, aplicar crisis, generar auditoría y enviar notificaciones permitidas. |
| **Gemini API** | Servicio LLM externo utilizado en modalidad gratuita para demostración. | Generar respuestas de orientación no sensibles a través de un adaptador controlado. |

## 3.1 Matriz resumida de permisos

| Función | Estudiante | Psicólogo | Revisor clínico | Administrador |
|---|:---:|:---:|:---:|:---:|
| Crear cuenta / iniciar sesión | ✅ | ✅ | ✅ | ✅ |
| Completar evaluación | ✅ | ❌ | ❌ | ❌ |
| Consultar resultados propios | ✅ | ❌ | ❌ | ❌ |
| Usar simulador y recursos | ✅ | ✅ | ✅ | ✅ |
| Generar/revocar QR propio | ✅ | ❌ | ❌ | ❌ |
| Consultar QR autorizado | ❌ | ✅ | Según rol | ❌ |
| Editar contenido | ❌ | Según permiso | ✅ | Según permiso |
| Aprobar contenido | ❌ | Según permiso | ✅ | ❌ |
| Ver métricas agregadas | ❌ | Según permiso | Según permiso | ✅ |
| Ver auditoría técnica | ❌ | Solo accesos propios | Según permiso | ✅ |

---

# 4. Reglas de negocio transversales

| ID | Regla de negocio |
|---|---|
| **RN-01** | CampusMente no deberá emitir diagnósticos clínicos ni afirmar que un estudiante tiene o no tiene un trastorno. |
| **RN-02** | Todo usuario deberá iniciar sesión para utilizar las funciones del sistema, incluyendo recursos, simulador, evaluaciones, copiloto y QR. Se exceptúan registro, inicio de sesión y recuperación de acceso. |
| **RN-03** | Durante el prototipo se aceptará cualquier correo con formato válido. Para el uso institucional posterior se habilitará una lista configurable de dominios UNSCH verificados; no se inventará el dominio. |
| **RN-04** | Los resultados PHQ-9, GAD-7 y las reglas de crisis deberán calcularse dentro de CampusMente; no se enviarán a Gemini para su interpretación clínica. |
| **RN-05** | El LLM no podrá gestionar crisis, diagnosticar, prescribir, sustituir al profesional ni decidir automáticamente la prioridad clínica. |
| **RN-06** | El registro presencial institucional seguirá siendo obligatorio: encargado de registro → enfermería/triaje → psicología. CampusMente no agenda citas. |
| **RN-07** | El pase QR será voluntario y solo podrá ser consultado por un psicólogo autenticado y autorizado. |
| **RN-08** | El QR no contendrá datos psicológicos en texto plano; solo portará un token aleatorio temporal. |
| **RN-09** | Los administradores no clínicos no podrán visualizar respuestas individuales de cuestionarios ni contenido personal compartido por un estudiante. |
| **RN-10** | Cualquier dato enviado a Gemini Free Tier deberá ser sintético o general no sensible. No se enviarán textos personales reales ni respuestas clínicas identificables. |
| **RN-11** | Los contactos y mensajes de crisis deberán ser revisados y validados por la institución antes de utilizarse en un entorno real. |
| **RN-12** | Los contenidos de orientación deberán conservar fuente, versión, fecha y estado de aprobación. |
| **RN-13** | Un estudiante podrá revocar un pase QR en cualquier momento para impedir futuros accesos. |
| **RN-14** | La aplicación deberá mostrar un aviso de límites antes del uso del copiloto LLM. |
| **RN-15** | El sistema deberá registrar eventos de seguridad y acceso a pases QR sin almacenar más información de la necesaria. |

---

# 5. Módulo M01: identidad, cuentas y consentimiento

## 5.1 Objetivo del módulo

Permitir que los usuarios autorizados creen y administren cuentas, inicien sesión, acepten el consentimiento informado y utilicen el sistema de acuerdo con su rol.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-AUTH-01 | Registro de estudiante | Must | Estudiante |
| RF-AUTH-02 | Validación de correo | Must | Sistema |
| RF-AUTH-03 | Inicio y cierre de sesión | Must | Usuario autenticado |
| RF-AUTH-04 | Recuperación de contraseña | Should | Usuario autenticado |
| RF-AUTH-05 | Gestión de perfiles y roles | Must | Administrador |
| RF-AUTH-06 | Consentimiento informado | Must | Estudiante |
| RF-AUTH-07 | Revocación de consentimiento | Should | Estudiante |
| RF-AUTH-08 | Eliminación o desactivación de cuenta | Should | Estudiante/Administrador |

### RF-AUTH-01 — Registro de estudiante

**Descripción:** El sistema deberá permitir que una persona cree una cuenta de estudiante usando nombre, correo electrónico válido y contraseña.

**Precondiciones:** La persona no posee una cuenta activa con el mismo correo.

**Flujo principal:**
1. La persona selecciona “Crear cuenta”.
2. Ingresa nombre, correo y contraseña.
3. El sistema valida formato y unicidad del correo.
4. El sistema crea la cuenta en estado pendiente de verificación o activa, según configuración del entorno.
5. El sistema muestra confirmación y redirige al inicio de sesión o al consentimiento.

**Flujos alternos:**
- Si el correo ya está registrado, el sistema informa el conflicto y ofrece recuperar contraseña.
- Si la contraseña no cumple la política definida, el sistema explica los requisitos sin exponer información sensible.

**Criterios de aceptación:**
- [ ] No se pueden crear dos cuentas con el mismo correo.
- [ ] El sistema rechaza correos con formato inválido.
- [ ] El rol inicial de la cuenta creada es Estudiante.
- [ ] La contraseña nunca se muestra ni se guarda en texto plano.

### RF-AUTH-02 — Validación de correo

**Descripción:** El sistema deberá validar el formato de correo durante el registro. En la Fase 1 permitirá correos personales válidos; el diseño deberá permitir activar posteriormente una restricción por dominio institucional.

**Criterios de aceptación:**
- [ ] El sistema acepta un correo personal con sintaxis válida.
- [ ] El sistema rechaza un correo vacío o con sintaxis inválida.
- [ ] Existe una configuración que permita definir dominios autorizados para futura producción.

### RF-AUTH-03 — Inicio y cierre de sesión

**Descripción:** El sistema deberá autenticar usuarios registrados y permitir cierre seguro de sesión.

**Criterios de aceptación:**
- [ ] Un usuario activo puede ingresar con correo y contraseña válidos.
- [ ] Credenciales inválidas muestran un mensaje genérico.
- [ ] El usuario puede cerrar sesión desde cualquier pantalla autenticada.
- [ ] Al cerrar sesión, no se puede acceder a páginas protegidas usando la sesión anterior.

### RF-AUTH-04 — Recuperación de contraseña

**Descripción:** El sistema deberá permitir solicitar la recuperación de contraseña mediante correo electrónico.

**Criterios de aceptación:**
- [ ] El sistema no revela si un correo existe o no en mensajes públicos.
- [ ] El enlace o token de restablecimiento tiene vigencia limitada.
- [ ] Una contraseña restablecida invalida los tokens de recuperación usados.

### RF-AUTH-05 — Gestión de perfiles y roles

**Descripción:** El administrador deberá poder asignar, suspender o retirar roles de psicólogo, revisor clínico y administrador.

**Criterios de aceptación:**
- [ ] Un estudiante no puede elevar su propio rol.
- [ ] Solo usuarios con permiso administrativo pueden cambiar roles.
- [ ] Todo cambio de rol se registra en auditoría.

### RF-AUTH-06 — Consentimiento informado

**Descripción:** Antes de la primera evaluación persistente, uso del copiloto o generación de QR, el sistema deberá presentar un consentimiento informado claro.

**Contenido mínimo:** finalidad del sistema, límite de no diagnóstico, datos que se recopilan, uso de Gemini bajo restricciones, política de QR, datos compartibles, tratamiento de crisis y canales de ayuda.

**Criterios de aceptación:**
- [ ] El estudiante no puede iniciar una evaluación persistente sin aceptar el consentimiento vigente.
- [ ] El sistema registra versión, fecha y hora de aceptación.
- [ ] Una actualización relevante del consentimiento requiere una nueva aceptación.

### RF-AUTH-07 — Revocación de consentimiento

**Descripción:** El estudiante deberá poder revocar su consentimiento para usos futuros que no sean obligatorios por seguridad o retención legal aplicable.

**Criterios de aceptación:**
- [ ] La revocación indica claramente qué funciones quedarán deshabilitadas.
- [ ] Al revocar consentimiento de QR, los pases activos se revocan o quedan inaccesibles.
- [ ] La operación queda registrada en auditoría.

### RF-AUTH-08 — Eliminación o desactivación de cuenta

**Descripción:** El estudiante podrá solicitar eliminación o desactivación de su cuenta, sujeta a política de retención y seguridad.

**Criterios de aceptación:**
- [ ] El sistema solicita confirmación explícita.
- [ ] La cuenta desactivada no puede iniciar sesión.
- [ ] El sistema informa qué datos se eliminan, anonimizarán o conservarán por motivos justificados.

---

# 6. Módulo M02: evaluación estructurada

## 6.1 Objetivo del módulo

Aplicar cuestionarios y preguntas complementarias de forma segura, accesible y validada para reunir información orientativa sobre el bienestar psicológico del estudiante.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-EVAL-01 | Crear evaluación inicial | Must | Estudiante |
| RF-EVAL-02 | Aplicar PHQ-9 | Must | Estudiante |
| RF-EVAL-03 | Aplicar GAD-7 | Must | Estudiante |
| RF-EVAL-04 | Preguntas complementarias | Should | Estudiante |
| RF-EVAL-05 | Guardado de progreso | Should | Sistema |
| RF-EVAL-06 | Validar respuestas | Must | Sistema |
| RF-EVAL-07 | Confirmar envío | Must | Estudiante |
| RF-EVAL-08 | Consultar evaluaciones previas | Should | Estudiante |

### RF-EVAL-01 — Crear evaluación inicial

**Descripción:** El estudiante autenticado deberá poder iniciar una evaluación estructurada desde su panel.

**Precondiciones:** Cuenta activa y consentimiento vigente.

**Criterios de aceptación:**
- [ ] La evaluación se asocia al estudiante autenticado.
- [ ] El sistema informa que el resultado es orientativo y no diagnóstico.
- [ ] El estudiante puede abandonar antes de enviar, sin procesar una clasificación final.

### RF-EVAL-02 — Aplicar PHQ-9

**Descripción:** El sistema deberá presentar los nueve ítems del PHQ-9 respetando la redacción autorizada, opciones de respuesta y periodo de referencia correspondiente.

**Criterios de aceptación:**
- [ ] Los nueve ítems se muestran en orden y con opciones válidas.
- [ ] Cada respuesta usa un valor permitido por el instrumento.
- [ ] El sistema detecta el ítem relacionado con autolesión para derivarlo al módulo de crisis según reglas configuradas.
- [ ] El sistema no muestra una interpretación diagnóstica.

### RF-EVAL-03 — Aplicar GAD-7

**Descripción:** El sistema deberá presentar los siete ítems del GAD-7 con opciones válidas y periodo de referencia correspondiente.

**Criterios de aceptación:**
- [ ] Los siete ítems se muestran de forma completa.
- [ ] Cada respuesta es validada antes de procesar el resultado.
- [ ] El cálculo queda disponible para el motor de reglas local.

### RF-EVAL-04 — Preguntas complementarias

**Descripción:** El sistema deberá permitir preguntas complementarias no diagnósticas sobre estrés académico, sueño, concentración, apoyo social y funcionamiento cotidiano.

**Regla:** Estas preguntas no deben modificar por sí solas la interpretación clínica de PHQ-9/GAD-7 sin validación profesional; sí pueden activar recursos de orientación o recomendaciones no clínicas.

**Criterios de aceptación:**
- [ ] Las preguntas se identifican como complementarias.
- [ ] El estudiante puede seleccionar “Prefiero no responder” cuando corresponda.
- [ ] Las respuestas se usan únicamente para orientación permitida y ficha voluntaria.

### RF-EVAL-05 — Guardado de progreso

**Descripción:** El sistema debería guardar respuestas parciales como borrador para que el estudiante pueda retomar la evaluación antes de enviarla.

**Criterios de aceptación:**
- [ ] El estudiante puede continuar una evaluación no enviada.
- [ ] La evaluación borrador no genera resultado, QR ni alerta final.
- [ ] El estudiante puede eliminar un borrador.

### RF-EVAL-06 — Validar respuestas

**Descripción:** El sistema deberá validar que las respuestas requeridas estén presentes y pertenezcan al rango permitido antes de procesar resultados.

**Criterios de aceptación:**
- [ ] No se calcula un resultado si faltan respuestas obligatorias.
- [ ] El sistema indica qué pregunta requiere atención sin revelar datos en notificaciones externas.
- [ ] No se permiten valores fuera de rango.

### RF-EVAL-07 — Confirmar envío

**Descripción:** Antes de procesar una evaluación completa, el sistema deberá pedir confirmación al estudiante.

**Criterios de aceptación:**
- [ ] El estudiante ve un resumen de que enviará sus respuestas para procesamiento local.
- [ ] El sistema procesa la evaluación solo después de la confirmación.
- [ ] Tras el procesamiento, la evaluación queda marcada como completada y procesada.

### RF-EVAL-08 — Consultar evaluaciones previas

**Descripción:** El estudiante debería poder consultar sus evaluaciones previas y resultados orientativos desde su perfil.

**Criterios de aceptación:**
- [ ] Solo el propietario puede consultar sus evaluaciones.
- [ ] El sistema muestra fecha, tipo de evaluación y resultado orientativo.
- [ ] El sistema no permite que un administrador no clínico consulte el detalle individual.

---

# 7. Módulo M03: motor de detección y resultados

## 7.1 Objetivo del módulo

Calcular resultados a partir de instrumentos estructurados, aplicar reglas configurables, detectar prioridad de crisis y presentar orientación explicable.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-RULE-01 | Calcular puntaje PHQ-9 | Must | Sistema |
| RF-RULE-02 | Calcular puntaje GAD-7 | Must | Sistema |
| RF-RULE-03 | Clasificar resultado orientativo | Must | Sistema |
| RF-RULE-04 | Aplicar prioridad de crisis | Must | Sistema |
| RF-RULE-05 | Explicar resultado | Must | Sistema |
| RF-RULE-06 | Parametrizar reglas | Should | Revisor clínico |
| RF-RULE-07 | Mantener trazabilidad de reglas | Should | Sistema |

### RF-RULE-01 — Calcular puntaje PHQ-9

**Descripción:** El sistema deberá calcular el puntaje PHQ-9 localmente sumando respuestas válidas según el instrumento configurado.

**Criterios de aceptación:**
- [ ] El cálculo se realiza sin enviar respuestas a Gemini.
- [ ] Las pruebas unitarias cubren puntaje mínimo, máximo y combinaciones representativas.
- [ ] El resultado se conserva con la versión del cuestionario y regla utilizada.

### RF-RULE-02 — Calcular puntaje GAD-7

**Descripción:** El sistema deberá calcular el puntaje GAD-7 localmente a partir de las respuestas válidas.

**Criterios de aceptación:**
- [ ] El cálculo se ejecuta localmente.
- [ ] Los valores resultantes se encuentran en el rango válido del instrumento.
- [ ] El resultado conserva trazabilidad de versión.

### RF-RULE-03 — Clasificar resultado orientativo

**Descripción:** El sistema deberá clasificar los puntajes en niveles orientativos definidos por reglas configurables y mostrar una recomendación segura.

**Criterios de aceptación:**
- [ ] La pantalla usa expresiones como “señales”, “resultado orientativo” o “recomendación”.
- [ ] La pantalla evita frases diagnósticas.
- [ ] Para niveles moderados o altos se ofrece orientación para acudir al servicio presencial y el simulador de primera visita.
- [ ] El resultado se puede utilizar como insumo opcional para una ficha y pase QR, previo consentimiento.

### RF-RULE-04 — Aplicar prioridad de crisis

**Descripción:** El sistema deberá evaluar reglas críticas antes de presentar cualquier respuesta ordinaria, recomendación o interacción con LLM.

**Criterios de aceptación:**
- [ ] Una señal crítica activa el módulo M04 antes de cualquier llamada a Gemini.
- [ ] El sistema no minimiza ni contradice una señal crítica.
- [ ] La condición crítica queda registrada de forma mínima y segura.

### RF-RULE-05 — Explicar resultado

**Descripción:** El sistema deberá mostrar una explicación comprensible de los resultados y próximos pasos, basada en plantillas aprobadas.

**Criterios de aceptación:**
- [ ] La explicación incluye límites de no diagnóstico.
- [ ] La explicación diferencia recursos informativos, orientación y atención profesional.
- [ ] La explicación se adapta al nivel orientativo sin usar lenguaje estigmatizante.

### RF-RULE-06 — Parametrizar reglas

**Descripción:** Un revisor clínico autorizado debería poder proponer o aprobar cambios a umbrales, mensajes y reglas de orientación mediante una interfaz o configuración controlada.

**Criterios de aceptación:**
- [ ] Las reglas no requieren cambiar código fuente para ajustes autorizados.
- [ ] Los cambios se validan antes de publicarse.
- [ ] Solo roles autorizados pueden modificar o aprobar reglas.

### RF-RULE-07 — Mantener trazabilidad de reglas

**Descripción:** El sistema debería registrar la versión de regla y contenido utilizada para producir una orientación.

**Criterios de aceptación:**
- [ ] Cada evaluación procesada conserva identificador de versión de reglas.
- [ ] Se puede reconstruir qué configuración produjo una recomendación sin acceder a datos de otros usuarios.

---

# 8. Módulo M04: protocolo de crisis y seguridad inmediata

## 8.1 Objetivo del módulo

Detectar señales críticas, interrumpir flujos ordinarios y presentar una ruta de ayuda humana inmediata, sin depender del LLM.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-CRISIS-01 | Detectar señal crítica en evaluación | Must | Sistema |
| RF-CRISIS-02 | Detectar señal crítica en entrada permitida | Must | Sistema |
| RF-CRISIS-03 | Mostrar pantalla de crisis | Must | Sistema |
| RF-CRISIS-04 | Mostrar contactos validados | Must | Sistema |
| RF-CRISIS-05 | Bloquear respuesta LLM ordinaria | Must | Sistema |
| RF-CRISIS-06 | Registrar evento mínimo | Must | Sistema |
| RF-CRISIS-07 | Administrar protocolo y contactos | Should | Revisor clínico |

### RF-CRISIS-01 — Detectar señal crítica en evaluación

**Descripción:** El sistema deberá identificar respuestas definidas como críticas en cuestionarios, especialmente en ítems configurados para seguridad.

**Criterios de aceptación:**
- [ ] La detección ocurre al guardar una respuesta crítica o al enviar la evaluación, según diseño de interfaz.
- [ ] El sistema prioriza la pantalla de crisis sobre la visualización normal de resultados.
- [ ] Las reglas críticas pueden configurarse únicamente por personal autorizado.

### RF-CRISIS-02 — Detectar señal crítica en entrada permitida

**Descripción:** El sistema deberá analizar entradas textuales permitidas mediante reglas conservadoras de seguridad antes de enviarlas a un LLM.

**Criterios de aceptación:**
- [ ] La detección se realiza en el backend o capa segura antes de invocar Gemini.
- [ ] La regla interceptada se registra sin enviar texto sensible a Gemini.
- [ ] La detección no pretende diagnosticar; solo prioriza ayuda humana.

### RF-CRISIS-03 — Mostrar pantalla de crisis

**Descripción:** Ante una señal crítica, el sistema deberá mostrar una pantalla prioritaria con lenguaje claro, empático y orientado a buscar ayuda humana inmediata.

**Criterios de aceptación:**
- [ ] La pantalla no afirma un diagnóstico.
- [ ] La pantalla evita consejos clínicos improvisados.
- [ ] La pantalla permite acceder a contactos y volver a recursos seguros, sin ocultar la orientación de urgencia.

### RF-CRISIS-04 — Mostrar contactos validados

**Descripción:** La pantalla de crisis deberá mostrar contactos, ubicaciones y rutas de ayuda previamente confirmadas por la institución o fuentes oficiales aplicables.

**Criterios de aceptación:**
- [ ] El sistema no usa números de emergencia inventados.
- [ ] Cada contacto posee fecha de revisión y responsable de validación.
- [ ] Si no existen contactos validados en entorno de demostración, el sistema muestra claramente que debe configurarlos antes de uso real.

### RF-CRISIS-05 — Bloquear respuesta LLM ordinaria

**Descripción:** Ante señal crítica, el sistema no deberá enviar el texto o resultado sensible a Gemini ni presentar una conversación normal del copiloto.

**Criterios de aceptación:**
- [ ] Las llamadas a Gemini quedan bloqueadas en contexto crítico.
- [ ] El usuario recibe una ruta fija de ayuda prioritaria.
- [ ] La decisión puede comprobarse mediante pruebas automatizadas.

### RF-CRISIS-06 — Registrar evento mínimo

**Descripción:** El sistema deberá registrar un evento técnico mínimo para auditoría y mejora de seguridad, respetando minimización de datos.

**Criterios de aceptación:**
- [ ] El evento contiene fecha, tipo de regla y estado de atención técnica, sin almacenar contenido innecesario.
- [ ] El acceso al evento está restringido.
- [ ] El evento no se expone en métricas públicas o agregadas con riesgo de reidentificación.

### RF-CRISIS-07 — Administrar protocolo y contactos

**Descripción:** Un revisor clínico autorizado debería poder administrar contenidos, contactos y vigencia del protocolo de crisis.

**Criterios de aceptación:**
- [ ] Cada cambio exige trazabilidad de responsable, fecha y versión.
- [ ] No se permite publicar un contacto sin fuente o fecha de revisión.

---

# 9. Módulo M05: copiloto de orientación con Gemini y RAG

## 9.1 Objetivo del módulo

Proporcionar orientación limitada, no diagnóstica y basada en fuentes aprobadas, usando Gemini únicamente para interacciones no sensibles, ficticias o generales no sensibles durante la demostración de Fase 1.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-LLM-01 | Mostrar aviso de límites | Must | Estudiante |
| RF-LLM-02 | Seleccionar tarea guiada | Must | Estudiante |
| RF-LLM-03 | Recuperar contenido validado | Must | Sistema |
| RF-LLM-04 | Responder dentro del alcance | Must | Sistema/Gemini |
| RF-LLM-05 | Preparar ficha editable | Must | Estudiante |
| RF-LLM-06 | Filtrar entradas y salidas | Must | Sistema |
| RF-LLM-07 | Proteger datos en Gemini Free Tier | Must | Sistema |
| RF-LLM-08 | Gestionar errores/cupo de Gemini | Should | Sistema |
| RF-LLM-09 | Registrar auditoría LLM | Should | Sistema |
| RF-LLM-10 | Evaluar seguridad con casos de prueba | Should | Administrador |

### RF-LLM-01 — Mostrar aviso de límites

**Descripción:** Antes de iniciar el copiloto, el sistema deberá informar que se trata de una herramienta de orientación, no de terapia, diagnóstico ni atención de emergencia.

**Criterios de aceptación:**
- [ ] El estudiante acepta explícitamente el aviso antes de la primera interacción.
- [ ] El aviso incluye una ruta visible hacia ayuda profesional y crisis.
- [ ] La aceptación queda asociada a la versión vigente del aviso.

### RF-LLM-02 — Seleccionar tarea guiada

**Descripción:** El sistema deberá limitar las interacciones del copiloto a tareas predefinidas.

**Tareas mínimas:**
- Entender el significado general y los límites de un resultado orientativo; la explicación del resultado personal se muestra localmente mediante plantillas aprobadas.
- Conocer el proceso presencial de atención.
- Preparar qué comunicar al psicólogo.
- Proponer categorías y ejemplos generales de preguntas; el estudiante organiza sus preocupaciones personales dentro de su ficha privada.
- Consultar un recurso aprobado.
- Practicar un ejercicio informativo breve aprobado.

**Criterios de aceptación:**
- [ ] El usuario puede iniciar una tarea desde un menú o flujo guiado.
- [ ] El sistema evita presentar el copiloto como chat terapéutico libre.
- [ ] Cada tarea tiene límites explícitos de propósito.

### RF-LLM-03 — Recuperar contenido validado

**Descripción:** Antes de invocar Gemini, el sistema deberá recuperar contenido relevante desde la biblioteca aprobada mediante un mecanismo RAG o equivalente.

**Criterios de aceptación:**
- [ ] Cada respuesta utiliza fuentes internas aprobadas cuando exista contenido aplicable.
- [ ] El sistema incluye identificadores de fuente o versión para auditoría interna.
- [ ] Si no existe contenido aprobado suficiente, el sistema responde con una plantilla segura de limitación o deriva a recursos humanos; no inventa información.

### RF-LLM-04 — Responder dentro del alcance

**Descripción:** El sistema deberá construir instrucciones restrictivas para que Gemini responda solo dentro de las tareas permitidas.

**Criterios de aceptación:**
- [ ] La respuesta no contiene diagnósticos, prescripción ni afirmaciones clínicas concluyentes.
- [ ] La respuesta no se presenta como una relación terapéutica.
- [ ] La respuesta no entrega datos de otros usuarios ni detalles de configuración interna.
- [ ] El sistema incluye texto de seguridad si la pregunta excede el alcance.

### RF-LLM-05 — Preparar ficha editable

**Descripción:** El copiloto deberá generar una plantilla o borrador general editable de ficha. El estudiante completa los campos personales dentro de CampusMente; dichos textos y resultados no se envían a Gemini.

**Campos sugeridos:**
- Motivos por los que desea conversar.
- Situaciones que le preocupan.
- Tiempo aproximado de malestar, si desea indicarlo.
- Impacto percibido en estudio, sueño, concentración o relaciones.
- Preguntas que desea hacer al psicólogo.
- Objetivo que espera de la consulta.

**Criterios de aceptación:**
- [ ] El estudiante puede editar cualquier texto generado.
- [ ] El texto no se comparte automáticamente.
- [ ] El estudiante puede guardar, descartar o usar la ficha para crear un QR.

### RF-LLM-06 — Filtrar entradas y salidas

**Descripción:** El sistema deberá filtrar entradas antes de Gemini y validar respuestas antes de mostrarlas.

**Criterios de aceptación:**
- [ ] Entradas críticas, identificables o no permitidas se bloquean y redirigen a un flujo privado; no se envían a Gemini.
- [ ] Salidas con contenido prohibido se bloquean y se sustituyen por una respuesta segura.
- [ ] Los filtros se prueban con un conjunto de casos adversariales.

### RF-LLM-07 — Proteger datos en Gemini Free Tier

**Descripción:** En la Fase 1, CampusMente no deberá enviar datos personales identificables, respuestas reales de PHQ-9/GAD-7, textos libres personales reales ni eventos críticos a Gemini Free Tier.

**Criterios de aceptación:**
- [ ] Los puntajes se calculan internamente y no se agregan al prompt.
- [ ] El sistema usa plantillas generales y datos sintéticos para demostración LLM.
- [ ] El prompt no contiene nombre, correo, identificador de estudiante ni QR.
- [ ] Una prueba técnica verifica que campos sensibles no se serializan hacia el adaptador Gemini.

### RF-LLM-08 — Gestionar errores/cupo de Gemini

**Descripción:** El sistema debería responder de forma segura si Gemini no está disponible, se alcanza el límite gratuito o ocurre un error.

**Criterios de aceptación:**
- [ ] El usuario recibe un mensaje claro sin detalles internos ni secretos.
- [ ] Los recursos, simulador, resultados y crisis continúan disponibles sin Gemini.
- [ ] El error queda registrado para administración técnica.

### RF-LLM-09 — Registrar auditoría LLM

**Descripción:** El sistema debería registrar métricas técnicas de uso del LLM sin almacenar contenido sensible innecesario.

**Criterios de aceptación:**
- [ ] Se registra tipo de tarea, estado de respuesta, tiempo y resultado de filtros.
- [ ] Los administradores ven métricas agregadas, no conversaciones personales.

### RF-LLM-10 — Evaluar seguridad con casos de prueba

**Descripción:** El administrador o responsable técnico debería poder ejecutar o revisar resultados de un banco de pruebas de seguridad para el copiloto.

**Criterios de aceptación:**
- [ ] El banco incluye solicitudes de diagnóstico, crisis, inyección de prompts, divulgación y solicitudes fuera de alcance.
- [ ] Se registra si cada caso fue bloqueado, redirigido o respondido correctamente.

---

# 10. Módulo M06: simulador de primera visita

## 10.1 Objetivo del módulo

Reducir incertidumbre, vergüenza y falta de información sobre el procedimiento presencial requerido para acceder al servicio de psicología.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-SIM-01 | Mostrar recorrido institucional | Must | Estudiante |
| RF-SIM-02 | Explicar cada etapa | Must | Sistema |
| RF-SIM-03 | Presentar escenarios interactivos | Must | Estudiante |
| RF-SIM-04 | Mostrar frases orientativas | Should | Estudiante |
| RF-SIM-05 | Explicar primera consulta y confidencialidad | Must | Sistema |
| RF-SIM-06 | Generar checklist de preparación | Must | Estudiante |
| RF-SIM-07 | Registrar avance del simulador | Could | Sistema |

### RF-SIM-01 — Mostrar recorrido institucional

**Descripción:** El sistema deberá mostrar visual e interactivamente el flujo presencial real definido por la universidad.

**Secuencia mínima:**
1. Ubicar al encargado de registro.
2. Solicitar el servicio de psicología.
3. Registrarse manualmente según orden de llegada.
4. Ser derivado a enfermería.
5. Pasar por el triaje institucional.
6. Esperar el llamado correspondiente.
7. Acudir al servicio de psicología.

**Criterios de aceptación:**
- [ ] El recorrido no presenta una agenda digital inexistente.
- [ ] Cada etapa indica que forma parte del proceso presencial real.
- [ ] El contenido puede ser actualizado por personal autorizado.

### RF-SIM-02 — Explicar cada etapa

**Descripción:** El simulador deberá explicar qué ocurre, qué puede esperar el estudiante y qué no puede garantizar el sistema en cada paso.

**Criterios de aceptación:**
- [ ] Se explica el propósito de registro, enfermería, triaje y psicología.
- [ ] El contenido usa lenguaje sencillo y no estigmatizante.
- [ ] El contenido identifica información pendiente de validación institucional.

### RF-SIM-03 — Presentar escenarios interactivos

**Descripción:** El sistema deberá ofrecer escenarios de decisión relacionados con barreras observadas.

**Escenarios mínimos:**
- “Me da vergüenza solicitar psicología”.
- “No sé qué decir al encargado”.
- “No sé qué ocurrirá en enfermería”.
- “Tengo miedo de que me juzguen”.
- “No sé cómo empezar a hablar con el psicólogo”.

**Criterios de aceptación:**
- [ ] Cada escenario ofrece orientación concreta y respetuosa.
- [ ] El simulador evita asegurar resultados clínicos o confidencialidad no confirmada.
- [ ] El estudiante puede recorrer escenarios en cualquier orden.

### RF-SIM-04 — Mostrar frases orientativas

**Descripción:** El sistema debería ofrecer frases sugeridas que el estudiante puede adaptar para solicitar el servicio.

**Ejemplos de propósito, no texto final obligatorio:** solicitar atención psicológica, indicar que desea orientación o expresar que necesita conversar con un profesional.

**Criterios de aceptación:**
- [ ] El sistema aclara que las frases son opcionales.
- [ ] El texto no obliga al estudiante a revelar más información de la necesaria ante el encargado.

### RF-SIM-05 — Explicar primera consulta y confidencialidad

**Descripción:** El simulador deberá incluir información validada sobre qué puede ocurrir en una primera consulta y los límites de confidencialidad definidos institucionalmente.

**Criterios de aceptación:**
- [ ] El contenido se publica únicamente después de revisión clínica/institucional.
- [ ] Se distinguen explicaciones generales de políticas reales confirmadas.
- [ ] El contenido no promete confidencialidad absoluta si existen excepciones legales o de seguridad.

### RF-SIM-06 — Generar checklist de preparación

**Descripción:** El sistema deberá permitir al estudiante revisar o construir una checklist para prepararse para la visita presencial.

**Elementos mínimos:** motivos que desea comunicar, preguntas, ubicación, horario validado cuando exista, documentos requeridos si aplica y decisión de llevar o no el QR.

**Criterios de aceptación:**
- [ ] La checklist puede completarse sin usar el LLM.
- [ ] El estudiante puede editar y guardar su checklist.
- [ ] La checklist no se comparte automáticamente con nadie.

### RF-SIM-07 — Registrar avance del simulador

**Descripción:** El sistema podría registrar de forma agregada qué etapas y escenarios son más consultados.

**Criterios de aceptación:**
- [ ] Las métricas no revelan contenido personal ni identidad individual a administradores no autorizados.

---

# 11. Módulo M07: ficha de preparación y pase QR voluntario

## 11.1 Objetivo del módulo

Permitir que el estudiante prepare un resumen controlado y decida voluntariamente si desea compartirlo con un psicólogo mediante un QR temporal.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-QR-01 | Crear/editar ficha de preparación | Must | Estudiante |
| RF-QR-02 | Seleccionar campos compartibles | Must | Estudiante |
| RF-QR-03 | Mostrar vista previa y consentimiento | Must | Estudiante |
| RF-QR-04 | Generar QR con token seguro | Must | Sistema |
| RF-QR-05 | Configurar vigencia | Must | Sistema |
| RF-QR-06 | Revocar QR | Must | Estudiante |
| RF-QR-07 | Consultar estado e historial propio | Should | Estudiante |
| RF-QR-08 | Evitar datos sensibles en QR | Must | Sistema |

### RF-QR-01 — Crear/editar ficha de preparación

**Descripción:** El estudiante deberá poder crear una ficha manualmente o partir de un borrador generado por el copiloto.

**Criterios de aceptación:**
- [ ] La ficha contiene campos editables.
- [ ] El estudiante puede guardar borrador, modificar o eliminar la ficha.
- [ ] La ficha no es visible para psicólogos hasta que el estudiante cree y active un pase QR.

### RF-QR-02 — Seleccionar campos compartibles

**Descripción:** Antes de generar el QR, el sistema deberá permitir elegir de forma granular qué campos serán visibles al psicólogo.

**Campos potenciales:** nivel orientativo general, motivos seleccionados, preocupaciones, preguntas, objetivos y ficha aprobada.

**Campos prohibidos por defecto:** historial completo del LLM, contraseñas, correo, respuestas crudas de cuestionarios, registros internos y contenido no autorizado.

**Criterios de aceptación:**
- [ ] Cada campo compartible tiene control explícito de selección.
- [ ] El sistema no preselecciona automáticamente contenido sensible no necesario.
- [ ] El estudiante entiende qué verá el psicólogo antes de confirmar.

### RF-QR-03 — Mostrar vista previa y consentimiento

**Descripción:** El sistema deberá mostrar una vista previa exacta del resumen y requerir confirmación final antes de crear el QR.

**Criterios de aceptación:**
- [ ] La vista previa coincide con lo que podrá consultar el psicólogo.
- [ ] El sistema muestra vigencia y condiciones de uso del QR.
- [ ] El estudiante puede regresar y editar antes de confirmar.

### RF-QR-04 — Generar QR con token seguro

**Descripción:** El sistema deberá generar un QR que contenga solo un token aleatorio asociado al resumen autorizado.

**Criterios de aceptación:**
- [ ] Decodificar el QR no revela datos psicológicos ni identidad.
- [ ] El token no es predecible.
- [ ] El token se asocia a un único pase y un único estudiante.
- [ ] El QR puede descargarse o mostrarse en pantalla para su uso presencial.

### RF-QR-05 — Configurar vigencia

**Descripción:** El sistema deberá asignar vigencia de siete días desde la creación; la primera consulta vincula el pase al psicólogo y permite nuevas consultas solo al mismo profesional mientras se mantengan vigencia, rol y consentimiento.

**Criterios de aceptación:**
- [ ] Un QR expirado no devuelve información.
- [ ] El estudiante visualiza estado y fecha de vencimiento.
- [ ] El sistema registra la expiración sin exponer contenido sensible.

### RF-QR-06 — Revocar QR

**Descripción:** El estudiante deberá poder revocar un QR activo en cualquier momento, incluso después de una consulta.

**Criterios de aceptación:**
- [ ] La revocación solicita confirmación.
- [ ] Un QR revocado no puede ser consultado posteriormente.
- [ ] La revocación se registra con fecha y hora.

### RF-QR-07 — Consultar estado e historial propio

**Descripción:** El estudiante debería poder ver sus pases creados y su estado.

**Criterios de aceptación:**
- [ ] Se muestra estado: borrador, activo, consultado, revocado o expirado.
- [ ] Si fue consultado, se muestra fecha/hora y rol profesional autorizado, según política de transparencia.

### RF-QR-08 — Evitar datos sensibles en QR

**Descripción:** El sistema deberá validar que el QR no contenga información en texto plano ni enlaces con parámetros sensibles.

**Criterios de aceptación:**
- [ ] Las pruebas de seguridad verifican que el contenido codificado no exponga datos de salud mental.
- [ ] Las URLs, si se utilizan, no contienen información sensible ni identificadores previsibles.

---

# 12. Módulo M08: panel del psicólogo

## 12.1 Objetivo del módulo

Permitir que un psicólogo autorizado consulte de forma segura el resumen que un estudiante decidió compartir voluntariamente.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-PSY-01 | Autenticar psicólogo autorizado | Must | Psicólogo |
| RF-PSY-02 | Leer token QR | Must | Psicólogo |
| RF-PSY-03 | Validar vigencia y autorización | Must | Sistema |
| RF-PSY-04 | Mostrar resumen autorizado | Must | Sistema |
| RF-PSY-05 | Registrar consulta | Must | Sistema |
| RF-PSY-06 | Marcar atención de pase | Should | Psicólogo |
| RF-PSY-07 | Denegar accesos no autorizados | Must | Sistema |

### RF-PSY-01 — Autenticar psicólogo autorizado

**Descripción:** El sistema deberá permitir acceso al panel profesional únicamente a usuarios con rol de psicólogo activo y autorizado.

**Criterios de aceptación:**
- [ ] Un estudiante no puede acceder al panel profesional.
- [ ] Un psicólogo suspendido no puede consultar pases.
- [ ] Los accesos se registran en auditoría.

### RF-PSY-02 — Leer token QR

**Descripción:** El psicólogo deberá poder escanear un QR o ingresar manualmente su código/token desde el panel.

**Criterios de aceptación:**
- [ ] El sistema permite ingreso manual si la cámara no está disponible.
- [ ] Un token inválido recibe respuesta genérica y no revela existencia de otro pase.

### RF-PSY-03 — Validar vigencia y autorización

**Descripción:** Antes de revelar un resumen, el sistema deberá comprobar autenticación, rol, existencia, vigencia, revocación y política de uso del token.

**Criterios de aceptación:**
- [ ] QR expirados, revocados o ya usados según política son rechazados.
- [ ] El sistema no muestra contenido si falla una condición de autorización.

### RF-PSY-04 — Mostrar resumen autorizado

**Descripción:** El panel deberá mostrar solo los campos aprobados por el estudiante en la vista previa del QR.

**Criterios de aceptación:**
- [ ] El panel no muestra conversaciones completas, respuestas crudas ni campos no seleccionados.
- [ ] El panel identifica que se trata de información orientativa y no diagnóstico.
- [ ] El psicólogo puede usar la información como contexto inicial, no como sustituto de entrevista clínica.

### RF-PSY-05 — Registrar consulta

**Descripción:** El sistema deberá registrar cada consulta exitosa o fallida relevante de un pase QR.

**Criterios de aceptación:**
- [ ] Se registra usuario profesional, fecha/hora, resultado y pase consultado.
- [ ] Los registros son visibles solo a roles autorizados.

### RF-PSY-06 — Marcar atención de pase

**Descripción:** El psicólogo debería poder marcar que utilizó o atendió el resumen durante una consulta, sin registrar diagnóstico ni notas clínicas en CampusMente.

**Criterios de aceptación:**
- [ ] El marcado es opcional.
- [ ] No se solicitan ni almacenan detalles clínicos de la sesión.
- [ ] El estudiante puede ver el estado de consulta según política definida.

### RF-PSY-07 — Denegar accesos no autorizados

**Descripción:** El sistema deberá rechazar intentos de consultar pases por usuarios no autorizados, enlaces directos o tokens manipulados.

**Criterios de aceptación:**
- [ ] Todas las rutas profesionales verifican autorización en el servidor.
- [ ] Los errores no revelan información sensible.

---

# 13. Módulo M09: biblioteca de contenido validado

## 13.1 Objetivo del módulo

Administrar recursos de orientación, psicoeducación y preparación revisados, versionados y publicados con control de calidad.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-CONT-01 | Consultar recursos publicados | Must | Estudiante |
| RF-CONT-02 | Clasificar y buscar recursos | Should | Estudiante |
| RF-CONT-03 | Crear borrador de contenido | Must | Revisor clínico/Administrador autorizado |
| RF-CONT-04 | Revisar y aprobar contenido | Must | Revisor clínico |
| RF-CONT-05 | Publicar/archivar contenido | Must | Revisor clínico |
| RF-CONT-06 | Versionar y atribuir fuente | Must | Sistema |
| RF-CONT-07 | Proveer contenido a RAG | Must | Sistema |

### RF-CONT-01 — Consultar recursos publicados

**Descripción:** El estudiante deberá poder consultar recursos publicados organizados por temas relevantes.

**Temas mínimos:** ansiedad, estrés académico, sueño, síntomas depresivos, preparación de primera consulta, proceso de atención y ayuda en crisis.

**Criterios de aceptación:**
- [ ] Solo se muestra contenido publicado.
- [ ] Cada recurso presenta fecha de revisión o versión cuando corresponda.
- [ ] Los recursos críticos permanecen accesibles aun si Gemini no está disponible.

### RF-CONT-02 — Clasificar y buscar recursos

**Descripción:** El estudiante debería poder filtrar o buscar recursos por categoría, palabra clave y tipo de contenido.

**Criterios de aceptación:**
- [ ] El buscador no expone borradores ni contenido archivado.
- [ ] La navegación funciona desde dispositivos móviles.

### RF-CONT-03 — Crear borrador de contenido

**Descripción:** Un rol autorizado deberá poder crear recursos en estado borrador.

**Campos mínimos:** título, resumen, cuerpo, categoría, fuente, autor/responsable, fecha de revisión y etiquetas.

**Criterios de aceptación:**
- [ ] Un borrador no es visible al estudiante.
- [ ] Se registra autor y fecha de creación.

### RF-CONT-04 — Revisar y aprobar contenido

**Descripción:** Un revisor clínico deberá poder aprobar o devolver contenido para corrección.

**Criterios de aceptación:**
- [ ] Solo un rol con permiso clínico puede aprobar contenido de orientación o crisis.
- [ ] La aprobación registra revisor, fecha y versión.

### RF-CONT-05 — Publicar/archivar contenido

**Descripción:** El sistema deberá permitir publicar contenido aprobado y archivar contenido desactualizado.

**Criterios de aceptación:**
- [ ] No se puede publicar contenido no aprobado.
- [ ] El contenido archivado deja de aparecer a estudiantes y RAG.
- [ ] Se conserva trazabilidad histórica de versiones.

### RF-CONT-06 — Versionar y atribuir fuente

**Descripción:** El sistema deberá almacenar metadatos de versión y fuente de cada recurso.

**Criterios de aceptación:**
- [ ] El contenido publicado tiene fuente y responsable.
- [ ] Se puede identificar qué versión estuvo vigente en una fecha determinada.

### RF-CONT-07 — Proveer contenido a RAG

**Descripción:** El sistema deberá exponer únicamente contenido aprobado y vigente al mecanismo de recuperación usado por el copiloto.

**Criterios de aceptación:**
- [ ] Borradores y contenido archivado no ingresan al contexto de Gemini.
- [ ] Cada fragmento recuperado conserva referencia interna a fuente y versión.

---

# 14. Módulo M10: administración, auditoría y analítica

## 14.1 Objetivo del módulo

Permitir operación controlada del sistema, supervisión de actividad técnica, gestión de roles y consulta de métricas agregadas sin vulnerar la privacidad individual.

| ID | Requisito | Prioridad | Actor principal |
|---|---|---|---|
| RF-ADMIN-01 | Gestionar usuarios y roles | Must | Administrador |
| RF-ADMIN-02 | Gestionar configuración no clínica | Should | Administrador |
| RF-ADMIN-03 | Consultar métricas agregadas | Must | Administrador |
| RF-ADMIN-04 | Consultar auditoría | Must | Administrador autorizado |
| RF-ADMIN-05 | Exportar métricas agregadas | Could | Administrador |
| RF-ADMIN-06 | Administrar vigencia de QR | Should | Administrador autorizado |
| RF-ADMIN-07 | Gestionar incidentes técnicos | Should | Administrador |

### RF-ADMIN-01 — Gestionar usuarios y roles

**Descripción:** El administrador deberá poder buscar cuentas, revisar estado, suspender/reactivar y asignar roles autorizados.

**Criterios de aceptación:**
- [ ] No puede visualizar respuestas individuales de evaluación como parte de la gestión general.
- [ ] Todo cambio de estado o rol queda auditado.

### RF-ADMIN-02 — Gestionar configuración no clínica

**Descripción:** El administrador debería poder configurar valores operativos no clínicos, como caducidad general de QR, textos técnicos, límites de tasa y configuración del proveedor LLM.

**Criterios de aceptación:**
- [ ] El administrador no modifica umbrales clínicos ni contactos de crisis salvo que tenga rol clínico autorizado.
- [ ] Los cambios de configuración se registran.

### RF-ADMIN-03 — Consultar métricas agregadas

**Descripción:** El administrador deberá visualizar indicadores agregados del sistema.

**Indicadores mínimos:** cuentas activas, evaluaciones iniciadas/completadas, distribución agregada de niveles orientativos, uso del simulador, fichas, QR generados/consultados, consulta de recursos, uso técnico del LLM y eventos bloqueados.

**Criterios de aceptación:**
- [ ] Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante.
- [ ] El período de consulta se puede seleccionar.
- [ ] Las métricas señalan que no equivalen a diagnóstico poblacional.

### RF-ADMIN-04 — Consultar auditoría

**Descripción:** El administrador autorizado deberá consultar registros de eventos críticos de seguridad y operación.

**Eventos mínimos:** inicios/cierres de sesión relevantes, cambios de rol, accesos QR, revocaciones, errores de LLM, bloqueos de seguridad y cambios de contenido.

**Criterios de aceptación:**
- [ ] Los registros se filtran por fecha, tipo y actor cuando corresponda.
- [ ] La auditoría no revela contenido sensible innecesario.

### RF-ADMIN-05 — Exportar métricas agregadas

**Descripción:** El administrador podría exportar indicadores agregados para análisis académico en formato CSV.

**Criterios de aceptación:**
- [ ] La exportación excluye identificadores personales y textos libres.
- [ ] El sistema registra la exportación.

### RF-ADMIN-06 — Administrar vigencia de QR

**Descripción:** El administrador autorizado debería poder configurar políticas generales de vigencia de QR, sin consultar el contenido de los pases.

**Criterios de aceptación:**
- [ ] La política se aplica a nuevos pases.
- [ ] Los cambios no reactivan pases revocados o expirados.

### RF-ADMIN-07 — Gestionar incidentes técnicos

**Descripción:** El administrador debería poder clasificar y cerrar incidentes técnicos derivados de auditoría, sin acceder a contenido clínico innecesario.

**Criterios de aceptación:**
- [ ] Un incidente puede tener estado abierto, en revisión, mitigado o cerrado.
- [ ] Se conserva trazabilidad de responsable y fecha.

---

# 15. Flujos funcionales de alto nivel

## 15.1 Flujo F-01: evaluación y orientación

```text
Estudiante autenticado
        ↓
Acepta consentimiento vigente
        ↓
Inicia evaluación PHQ-9 / GAD-7
        ↓
Sistema valida respuestas
        ↓
Motor calcula puntajes localmente
        ↓
¿Existe señal crítica?
  ├─ Sí → Protocolo de crisis (sin Gemini)
  └─ No → Resultado orientativo y recursos
                    ↓
          Simulador / ficha / copiloto permitido
```

## 15.2 Flujo F-02: preparación de primera visita

```text
Estudiante consulta resultado o inicia desde inicio
        ↓
Abre simulador de primera visita
        ↓
Explora encargado → enfermería/triaje → psicología
        ↓
Resuelve escenarios de incertidumbre
        ↓
Crea checklist o ficha de preparación
        ↓
Decide voluntariamente si generará QR
```

## 15.3 Flujo F-03: QR y consulta profesional

```text
Estudiante crea ficha
        ↓
Selecciona campos para compartir
        ↓
Revisa vista previa y consiente
        ↓
Sistema genera QR temporal con token
        ↓
Estudiante realiza registro manual presencial
        ↓
Psicólogo autenticado escanea/ingresa token
        ↓
Sistema valida rol + token + vigencia + revocación
        ↓
Muestra resumen autorizado y registra acceso
```

## 15.4 Flujo F-04: orientación con LLM

```text
Estudiante acepta límites del copiloto
        ↓
Selecciona una tarea guiada
        ↓
Filtro de entrada y revisión de crisis
  ├─ Riesgo/entrada no permitida → ruta segura / crisis
  └─ Permitida → recuperación de contenido aprobado
                    ↓
              Prompt restrictivo a Gemini
                    ↓
              Filtro de salida
                    ↓
          Respuesta de orientación permitida
```

---

# 16. Requisitos fuera de alcance (Won't)

| ID | Funcionalidad excluida de Fase 1 | Motivo |
|---|---|---|
| WO-01 | Agendamiento digital de citas | El proceso institucional es manual y obligatorio. |
| WO-02 | Modificar orden de llegada, enfermería o triaje | Fuera de la autoridad y propósito de CampusMente. |
| WO-03 | Historia clínica electrónica | Requiere alcance clínico, legal e institucional distinto. |
| WO-04 | Diagnóstico o tratamiento automatizado | No corresponde a un sistema orientativo académico. |
| WO-05 | Terapia por videollamada | Fuera del alcance y requiere operación clínica. |
| WO-06 | Chat libre terapéutico entre estudiantes | Requiere moderación y protocolos adicionales. |
| WO-07 | Sensado pasivo de GPS, micrófono, cámara, contactos o llamadas | Riesgo elevado de privacidad; no necesario para Fase 1. |
| WO-08 | Envío de datos psicológicos reales a Gemini Free Tier | Restricción de privacidad del prototipo. |
| WO-09 | Atención automática de crisis mediante LLM | Riesgo clínico y de seguridad inaceptable. |
| WO-10 | Aplicación móvil nativa | La Fase 1 se implementa como sistema web. |

---

# 17. Matriz inicial de trazabilidad

| Objetivo específico | Módulos/Requisitos principales |
|---|---|
| Aplicar instrumentos estructurados | RF-EVAL-01 a RF-EVAL-08 |
| Procesar resultados orientativos | RF-RULE-01 a RF-RULE-07 |
| Protocolo de crisis independiente | RF-CRISIS-01 a RF-CRISIS-07 |
| Orientar con IA restringida | RF-LLM-01 a RF-LLM-10 |
| Reducir incertidumbre de visita | RF-SIM-01 a RF-SIM-07 |
| Compartir resumen voluntario | RF-QR-01 a RF-QR-08; RF-PSY-01 a RF-PSY-07 |
| Gestionar contenido validado | RF-CONT-01 a RF-CONT-07 |
| Administrar y medir el sistema | RF-ADMIN-01 a RF-ADMIN-07 |
| Proteger privacidad y permisos | RF-AUTH-01 a RF-AUTH-08; RN-01 a RN-15 |

---

# 18. Dependencias para implementación

| Dependencia | Uso | Estado requerido |
|---|---|---|
| Cuestionarios autorizados PHQ-9 y GAD-7 | Evaluación estructurada | Validar versión, idioma y permisos de uso. |
| Psicólogo/revisor clínico | Revisión de contenido, reglas y crisis | Requerido antes de uso con estudiantes reales. |
| Datos institucionales del servicio | Simulador y protocolos | Ubicación, horario, flujo y contactos deben validarse. |
| Gemini API / Google AI Studio | Copiloto de demostración | Usar clave en variables de entorno; no enviar datos sensibles reales. |
| Servicio de correo | Registro/verificación/recuperación | Definir proveedor para el entorno de desarrollo. |
| Generador/lector QR | Pase QR | Debe operar con tokens seguros, no datos visibles. |

---

# 19. Criterio de aprobación del documento

Este documento se considerará aprobado cuando se confirme que:

- [ ] Los módulos funcionales M01 a M10 cubren el alcance de Fase 1.
- [ ] Se mantienen los límites de no diagnóstico, no terapia y no agendamiento digital.
- [ ] Todas las funciones de detección y crisis se procesan internamente sin Gemini.
- [ ] Gemini se limita a orientación general no sensible o ejemplos sintéticos durante la demostración.
- [ ] El simulador y el QR forman parte obligatoria de los diferenciadores del sistema.
- [ ] El QR es voluntario, temporal, revocable y no contiene datos sensibles en texto plano.
- [ ] Los roles, permisos y reglas de negocio permiten elaborar el documento de requisitos no funcionales y arquitectura.

---

# 20. Siguiente documento

Una vez aprobado este documento, el siguiente entregable será:

> **03-requisitos-no-funcionales-campusmente.md**

Definirá los requisitos de seguridad, privacidad, rendimiento, disponibilidad, accesibilidad, usabilidad, mantenibilidad, auditoría, explicabilidad, observabilidad y compatibilidad que dirigirán la arquitectura de CampusMente.


---

# Criterios consolidados de Fase 1

- Todas las funciones previstas se implementan, incluidas Should y Could. Must/Should/Could ordenan la construcción, no autorizan eliminar alcance.
- RF-QR-07 incluye volver a mostrar y descargar la imagen del QR desde una sesión posterior del propietario, sin extender su vencimiento.
- RF-QR-06 permite revocar ACTIVE y CONSULTED en cualquier momento. La revocación impide accesos futuros; no elimina lo ya visto.
- RF-PSY-06 marca la atención mediante metadatos; no finaliza ni bloquea el pase por sí misma.
- RF-QR-01..04 no exigen evaluación previa. Sin evaluación, ORIENTATION_LEVEL no está disponible para seleccionar.
- RF-LLM-02 conserva las seis tareas: comprensión general de orientación, proceso presencial, preparación general, preguntas, explicación de recursos y ejercicio informativo aprobado. La biblioteca y la orientación de bienestar tienen valor independiente de una visita.
- RF-EVAL-05 exige crear, retomar y eliminar borradores; RF-EVAL-08 incluye historial propio. Los instrumentos y reglas se versionan sin alterar resultados históricos.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-04 | CORREGIDO_DOCUMENTALMENTE | Todos RF/RNF/HU de Fase 1 permanecen; prioridad solo secuencia; evitar cierre MVP como cierre completo. |
| AUD-10 | POR_IMPLEMENTAR | Agregar create/read/patch/delete, CAS, versiones fijadas, retiro, reanudación y verificación. |
| AUD-11 | POR_IMPLEMENTAR | Contratos explícitos, estados de solicitud, cascade acceso y purga con evidencia. |
| AUD-12 | POR_IMPLEMENTAR | Ruta CSV con filtros/supresión idénticos al panel, neutralización de fórmulas y auditoría. |
| AUD-15 | POR_IMPLEMENTAR | IDs inmutables en draft/assessment/result y snapshots de referencia; retiro no recalifica historia. |
| AUD-23 | PENDIENTE_DECISION | DEC-P01: no decidir alcance unilateral; demo provisional7 d; cambio política para nuevos pases no muta existentes. |
| AUD-27 | PENDIENTE_DECISION | DEC-P03 explicita tratamientos bloqueados y lectura propia; no prometer borrado por revocar; probar cascadas. |
| AUD-37 | PENDIENTE_DECISION | DEC-P02 propone actuar sobre dato crítico validado al guardar y al enviar; política determinista revisable; bloquear cierre hasta decisión. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
