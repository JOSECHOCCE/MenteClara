# CampusMente
## Sistema inteligente de detección temprana y orientación psicológica universitaria

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Visión y definición del sistema |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Base funcional para requisitos y arquitectura |

---

## Control del documento

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Primera definición integral del sistema CampusMente |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 4507–5170; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Resumen ejecutivo

**CampusMente** es un sistema web de detección temprana y orientación psicológica dirigido a estudiantes de la Universidad Nacional de San Cristóbal de Huamanga (UNSCH). Su finalidad es ayudar al estudiante a reconocer señales iniciales asociadas con ansiedad, síntomas depresivos, estrés académico y otras dificultades de bienestar psicológico, brindándole información comprensible, recursos validados y una guía segura para acercarse al servicio presencial de psicología de la universidad.

El proyecto surge de la observación de que la universidad dispone de atención psicológica profesional, pero aparentemente el servicio recibe poca afluencia de estudiantes. La existencia de un servicio no garantiza que el estudiante lo conozca, comprenda cómo puede ayudarlo o se sienta preparado para acudir. La vergüenza, el temor a ser juzgado, la incertidumbre sobre la primera visita, el desconocimiento del procedimiento y la dificultad para expresar un malestar pueden impedir el primer acercamiento.

CampusMente no reemplaza a los psicólogos, no realiza diagnósticos clínicos, no prescribe tratamientos y no modifica el protocolo presencial institucional. Su función es detectar señales de manera orientativa, explicar las alternativas disponibles, reducir la incertidumbre y facilitar que el estudiante tome una decisión informada para buscar ayuda profesional cuando la necesite.

La primera versión será una aplicación web funcional. Incorporará cuestionarios estructurados, un motor de reglas explicable, un protocolo de crisis independiente, una biblioteca de contenido validado, un copiloto de orientación basado en un modelo de lenguaje limitado mediante reglas y recuperación de información validada, un simulador de la primera visita y un pase QR voluntario que el estudiante podrá compartir con el psicólogo.

---

# 2. Contexto institucional

## 2.1 Servicio actual observado

La universidad ofrece servicios de atención, entre ellos psicología. El procedimiento observado para acceder a dichos servicios es presencial y manual:

```text
Estudiante llega a la universidad
            ↓
Registro manual con el encargado de atención/citas
            ↓
El encargado registra según orden de llegada
            ↓
Derivación a enfermería
            ↓
Triaje o atención inicial en enfermería
            ↓
Llamado según orden de llegada
            ↓
Atención en el servicio solicitado: psicología
```

Este protocolo institucional debe mantenerse. CampusMente no agenda citas, no reemplaza al encargado, no altera el orden de llegada y no sustituye el triaje de enfermería.

## 2.2 Problema observado

Aunque el servicio psicológico existe, algunos estudiantes pueden no acudir o postergar su visita. Entre las posibles barreras se encuentran:

- Desconocer que el servicio psicológico existe o dónde se encuentra.
- No saber cómo solicitar el servicio ante el encargado.
- Sentir vergüenza, temor al juicio o incomodidad al pedir atención psicológica.
- Desconocer qué ocurrirá en enfermería, en el triaje o en la primera consulta.
- No saber si lo que sienten justifica buscar ayuda profesional.
- Tener dificultad para explicar lo que les sucede durante un primer encuentro.
- Creer que la atención psicológica está destinada únicamente a situaciones graves.

## 2.3 Oportunidad de mejora

CampusMente se propone como una capa digital previa y complementaria a la atención presencial. Ayuda al estudiante a pasar de la duda a una acción informada:

```text
Duda o malestar
      ↓
Autoevaluación orientativa
      ↓
Comprensión del resultado y recursos validados
      ↓
Preparación para la primera visita
      ↓
Registro presencial obligatorio de la universidad
      ↓
Atención profesional en psicología
```

---

# 3. Problema de diseño

## 3.1 Pregunta central

> ¿Cómo puede un sistema web detectar tempranamente posibles señales de problemas psicológicos en estudiantes universitarios y orientarlos de forma segura hacia el servicio profesional presencial, sin sustituir el diagnóstico ni modificar el protocolo institucional de atención?

## 3.2 Enunciado del problema

Los estudiantes pueden experimentar síntomas de ansiedad, estado de ánimo bajo, estrés académico, problemas de sueño, dificultades de concentración u otras señales de malestar psicológico. Sin embargo, no siempre identifican estas señales, no saben cuándo buscar apoyo o no se sienten preparados para iniciar el proceso presencial de atención.

La ausencia de una herramienta de orientación temprana y preparación para la primera visita puede contribuir a que los estudiantes pospongan o eviten acercarse al servicio psicológico disponible.

---

# 4. Visión del producto

## 4.1 Declaración de visión

> Para los estudiantes de la UNSCH que requieren orientación inicial sobre su bienestar psicológico pero no saben si, cómo o cuándo acudir al servicio de psicología, **CampusMente** será un sistema web de detección temprana y orientación psicológica que aplicará evaluaciones estructuradas, explicará resultados de forma comprensible, reducirá la incertidumbre sobre el proceso presencial y permitirá preparar un resumen voluntario para el psicólogo. A diferencia de un chatbot terapéutico o una agenda digital, CampusMente no diagnostica, no reemplaza la atención profesional y respeta el flujo presencial manual de la universidad.

## 4.2 Propósito

Facilitar el primer acercamiento voluntario, informado y seguro de los estudiantes hacia el servicio presencial de psicología mediante detección temprana orientativa, psicoeducación, preparación de la visita y comunicación controlada por el estudiante.

## 4.3 Propuesta de valor

| Beneficiario | Valor que aporta CampusMente |
|---|---|
| **Estudiante** | Orientación privada, comprensible y no estigmatizante; preparación para acudir al servicio presencial; control sobre la información que desea compartir. |
| **Psicólogo** | Resumen opcional y estructurado de las preocupaciones que el estudiante desea comunicar, sin sustituir la entrevista clínica. |
| **Universidad** | Información agregada y no identificable sobre uso, necesidades y efectividad del sistema como canal de orientación. |
| **Curso de Arquitectura de Software** | Caso de estudio completo con seguridad, privacidad, IA restringida, trazabilidad, interoperabilidad ligera y decisiones arquitectónicas justificables. |

---

# 5. Objetivos

## 5.1 Objetivo general

Diseñar e implementar una plataforma web denominada CampusMente que permita detectar tempranamente señales orientativas relacionadas con problemas psicológicos en estudiantes universitarios, brindar orientación segura mediante contenido validado y un asistente de IA controlado, y facilitar la preparación voluntaria para acceder al servicio presencial de psicología de la UNSCH.

## 5.2 Objetivos específicos

1. Aplicar instrumentos estructurados para identificar señales relacionadas con síntomas depresivos, ansiedad y otras condiciones de bienestar relevantes para el contexto universitario.
2. Implementar un motor de reglas transparente que calcule puntajes, clasifique señales orientativas y determine rutas de orientación.
3. Diseñar un protocolo de crisis que funcione de manera independiente del modelo de lenguaje.
4. Implementar un copiloto LLM restringido para explicar resultados, responder dudas permitidas y ayudar al estudiante a preparar la primera consulta.
5. Desarrollar un simulador interactivo del proceso presencial real: encargado de registro, enfermería, triaje y atención psicológica.
6. Implementar un pase de orientación mediante QR, controlado por el estudiante y consultable únicamente por un psicólogo autorizado.
7. Ofrecer una biblioteca de recursos revisados y versionados.
8. Proteger los datos sensibles mediante consentimiento, minimización de datos, control de acceso, auditoría y separación de responsabilidades.
9. Generar métricas agregadas que permitan evaluar uso, preparación para la visita y efectividad del canal de orientación.
10. Documentar el desarrollo AI-first con criterios de supervisión, pruebas, trazabilidad y evaluación de seguridad.

---

# 6. Alcance de la Fase 1

## 6.1 Incluido

La Fase 1 comprende una aplicación web funcional con los módulos descritos en esta sección.

### 6.1.1 Acceso, identidad y consentimiento

- Registro e inicio de sesión para estudiantes identificados. En el prototipo se acepta cualquier correo con formato válido; el uso institucional posterior restringirá el dominio a los correos UNSCH verificados, configurables y todavía por confirmar.
- Todas las funciones del sistema requieren cuenta y sesión activa. Registro, inicio de sesión y recuperación de acceso son las excepciones necesarias para entrar.
- Roles: estudiante, psicólogo y administrador.
- Consentimiento informado antes de iniciar evaluaciones o utilizar el copiloto LLM.
- Configuración de privacidad y autorización explícita antes de compartir un pase QR.
- Gestión básica de sesiones, recuperación de contraseña y cierre de sesión.

### 6.1.2 Detección estructurada

- Aplicación digital de PHQ-9 para identificar frecuencia de síntomas depresivos durante las últimas dos semanas.
- Aplicación digital de GAD-7 para identificar severidad de síntomas de ansiedad.
- Preguntas complementarias no diagnósticas sobre estrés académico, sueño, concentración, apoyo social y funcionamiento cotidiano.
- Validación de respuestas incompletas o inconsistentes.
- Presentación de resultados como señales orientativas, nunca como diagnóstico.

### 6.1.3 Motor de reglas explicable

- Cálculo reproducible de puntajes de los instrumentos utilizados.
- Clasificación orientativa de señales mínimas, leves, moderadas, altas o críticas, según reglas validadas antes del uso real.
- Reglas de prioridad para respuestas críticas.
- Explicación de por qué se presenta determinada recomendación.
- Parametrización de umbrales para facilitar futuras revisiones por profesionales.

### 6.1.4 Protocolo de crisis

- Interceptación de respuestas críticas en cuestionarios, formularios y conversaciones permitidas.
- Mensajes fijos, claros y no ambiguos.
- Visualización de contactos y rutas de ayuda previamente validados por la institución.
- Registro mínimo de eventos de crisis con controles de privacidad.
- Separación lógica del LLM: el modelo no decide ni gestiona una situación crítica.

### 6.1.5 Copiloto de orientación con LLM y RAG

- Explicación general de qué significa un resultado orientativo y sus límites. La explicación del resultado individual se genera localmente mediante reglas y plantillas revisadas; no se envía a Gemini.
- Respuesta a preguntas frecuentes sobre el sistema y el procedimiento institucional.
- Flujos guiados con categorías y ejemplos generales para organizar preguntas y objetivos; el estudiante incorpora sus preocupaciones personales en la ficha privada dentro de CampusMente.
- Generación de plantillas y borradores generales editables de ficha de preparación, sin enviar su contenido personal a Gemini.
- Recuperación de respuestas desde contenido institucional y material revisado mediante RAG.
- Restricciones de comportamiento y filtros de seguridad de entrada y salida.
- Registro técnico de interacciones para auditoría, evitando conservar información innecesaria.

### 6.1.6 Simulador de primera visita

- Recorrido interactivo del proceso presencial real:
  1. Ubicar al encargado de atención.
  2. Solicitar el servicio de psicología.
  3. Registrarse de forma manual según el orden de llegada.
  4. Acudir a enfermería.
  5. Pasar por el triaje institucional.
  6. Esperar el llamado.
  7. Ingresar al servicio de psicología.
- Escenarios relacionados con vergüenza, temor al juicio, falta de palabras para solicitar ayuda e incertidumbre sobre la consulta.
- Frases orientativas y no obligatorias que el estudiante puede usar para solicitar el servicio.
- Checklist de preparación para la visita.
- Explicación de confidencialidad basada en información aprobada por el servicio correspondiente.

### 6.1.7 Pase de orientación con QR

- Generación de un QR con token aleatorio y vigencia de siete días desde su creación. La primera consulta vincula el pase al psicólogo; solo ese profesional puede reabrirlo mientras esté vigente y autorizado.
- Selección explícita de la información que el estudiante desea compartir.
- Compartición opcional de motivos, preocupaciones, preguntas y nivel orientativo.
- Posibilidad de aprobar, editar o cancelar el pase antes de mostrarlo al psicólogo.
- Caducidad a los siete días, revocación en cualquier momento y posibilidad de volver a mostrar o descargar el QR desde «Mis pases QR».
- El QR contendrá solo un token; los datos se consultarán de forma segura en el servidor.

### 6.1.8 Panel del psicólogo

- Autenticación con rol de psicólogo autorizado.
- Lectura de QR o ingreso de código temporal.
- Consulta del resumen estrictamente autorizado por el estudiante.
- Marcado de consulta del pase y trazabilidad de acceso.
- Gestión de recursos y revisión de contenido, según permisos definidos.

### 6.1.9 Biblioteca de contenidos validados

- Recursos sobre ansiedad, estrés académico, síntomas depresivos, sueño, regulación básica y preparación para la consulta.
- Preguntas frecuentes sobre la atención psicológica universitaria.
- Estados de contenido: borrador, en revisión, aprobado, publicado y archivado.
- Metadatos: fuente, versión, responsable, fecha de revisión y estado.

### 6.1.10 Administración, auditoría y métricas

- Gestión de cuentas y roles administrativos.
- Gestión de recursos de la biblioteca.
- Auditoría de accesos al pase QR, cambios de contenido y eventos técnicos relevantes.
- Métricas agregadas y desidentificadas sobre evaluaciones, uso del simulador, pases generados, pases consultados y uso del copiloto.
- Panel de indicadores sin exposición de información clínica individual a perfiles no autorizados.

## 6.2 Fuera de alcance de la Fase 1

Los siguientes elementos no forman parte de la primera versión, aunque podrán evaluarse como evolución:

- Agenda digital de citas o modificación del protocolo manual de atención.
- Historia clínica electrónica institucional.
- Diagnóstico psicológico, prescripción o tratamiento clínico automatizado.
- Teleconsulta, videollamada terapéutica o reemplazo de sesiones presenciales.
- Comunidad o chat abierto entre pares.
- Monitoreo pasivo por GPS, micrófono, cámara, contactos, llamadas o actividad externa del dispositivo.
- Aplicación móvil nativa.
- Integración con Google Calendar u otros calendarios.
- Predicción basada en machine learning longitudinal.
- Sistema de atención escalonada completo.

---

# 7. Principios y límites clínicos

## 7.1 Detección no es diagnóstico

CampusMente identifica señales y niveles orientativos, pero no determina que una persona tenga un trastorno psicológico. El diagnóstico pertenece a un profesional de salud mental mediante una evaluación clínica integral.

El sistema deberá usar frases como:

> “Tus respuestas indican señales que podrían requerir una evaluación profesional.”

El sistema no deberá usar frases como:

> “Tienes depresión.”

## 7.2 Función complementaria

CampusMente complementa, pero no sustituye, al psicólogo, enfermería, triaje ni el proceso institucional de registro presencial.

## 7.3 Autonomía del estudiante

El estudiante conserva el control sobre:

- iniciar o no una evaluación;
- utilizar o no el copiloto;
- generar o no un pase QR;
- seleccionar qué información comparte;
- revocar un pase en cualquier momento para impedir futuros accesos;
- consultar, corregir o solicitar eliminación de sus datos, según políticas aplicables.

---

# 8. Usuarios, actores y roles

| Actor | Descripción | Capacidades principales |
|---|---|---|
| **Persona sin sesión** | Visitante que todavía no accede al sistema. | Registrarse, iniciar sesión y recuperar el acceso; no usar evaluaciones, recursos, simulador, copiloto o QR. |
| **Estudiante registrado** | Estudiante con cuenta autenticada. | Realizar evaluaciones, usar copiloto, guardar ficha, generar/revocar QR y consultar historial permitido. |
| **Psicólogo autorizado** | Profesional autorizado para consultar pases voluntariamente compartidos. | Consultar QR vigente, visualizar resumen autorizado, marcar acceso y revisar recursos según permisos. |
| **Administrador** | Responsable técnico o funcional no clínico, con permisos restringidos. | Gestionar usuarios, roles, auditoría, contenido y métricas agregadas. |
| **Revisor clínico** | Profesional responsable de aprobar contenido, reglas y mensajes críticos. | Revisar, aprobar, archivar o actualizar contenido y parámetros clínicos. |
| **Servicio LLM externo** | Proveedor del modelo de lenguaje. | Generar respuestas permitidas a partir de instrucciones, filtros y contexto RAG. |

---

# 9. Módulos y responsabilidad principal

| Código | Módulo | Responsabilidad |
|---|---|---|
| M01 | Identidad y consentimiento | Gestionar acceso, roles, sesiones y consentimiento. |
| M02 | Evaluación estructurada | Presentar cuestionarios y capturar respuestas válidas. |
| M03 | Motor de detección | Calcular resultados, aplicar reglas y emitir orientación inicial. |
| M04 | Seguridad y crisis | Interceptar señales críticas y activar rutas de ayuda. |
| M05 | Copiloto LLM/RAG | Explicar, orientar y preparar la ficha bajo límites estrictos. |
| M06 | Simulador de primera visita | Reducir incertidumbre respecto al flujo presencial. |
| M07 | Pase QR | Crear, autorizar, revocar y consultar resúmenes voluntarios. |
| M08 | Panel del psicólogo | Permitir acceso controlado al resumen compartido. |
| M09 | Biblioteca validada | Gestionar contenido confiable, versionado y aprobable. |
| M10 | Administración y analítica | Gestionar operación, auditoría y métricas agregadas. |

---

# 10. Flujo funcional principal

## 10.1 Flujo de orientación estándar

```text
1. El estudiante ingresa a CampusMente.
2. Revisa y acepta el consentimiento informado.
3. Completa una evaluación estructurada.
4. El motor de reglas calcula puntajes y revisa señales críticas.
5. Si no hay señal crítica, el sistema muestra un resultado orientativo.
6. El estudiante puede consultar recursos, usar el copiloto o iniciar el simulador.
7. El copiloto puede ayudar a preparar una ficha para la primera consulta.
8. El estudiante decide si genera un pase QR voluntario.
9. Si decide acudir, sigue el registro manual obligatorio de la universidad.
10. El estudiante puede mostrar el QR al psicólogo autorizado.
11. El psicólogo consulta solo el resumen aprobado por el estudiante.
```

## 10.2 Flujo ante señales moderadas o altas

```text
Evaluación completada
        ↓
Resultado orientativo moderado o alto
        ↓
Explicación comprensible y no diagnóstica
        ↓
Recomendación de acercamiento al servicio psicológico
        ↓
Simulador de primera visita
        ↓
Preparación de ficha y QR opcional
        ↓
Registro presencial obligatorio
```

## 10.3 Flujo ante señal crítica

```text
Respuesta crítica detectada
        ↓
El motor de crisis toma prioridad
        ↓
Se interrumpe el flujo ordinario y el LLM no decide
        ↓
Se muestran instrucciones breves y contactos validados
        ↓
Se recomienda buscar ayuda humana inmediata
        ↓
Se registra el mínimo evento técnico necesario
```

## 10.4 Flujo del pase QR

```text
Estudiante completa evaluación o ficha
        ↓
Selecciona información que desea compartir
        ↓
Revisa vista previa y confirma consentimiento
        ↓
Sistema crea token temporal y QR
        ↓
Estudiante realiza el proceso presencial manual
        ↓
Muestra QR voluntariamente al psicólogo
        ↓
Psicólogo autenticado consulta token
        ↓
Sistema registra acceso y muestra resumen autorizado
```

---

# 11. Uso de inteligencia artificial

## 11.1 Enfoque AI-first de desarrollo

CampusMente será construido con apoyo integral de herramientas de IA durante investigación, definición de requisitos, diseño, programación, pruebas, documentación y despliegue. El uso de IA estará bajo supervisión técnica del autor del proyecto.

Principio rector:

> La IA propone, acelera y automatiza tareas; el responsable humano revisa, prueba, aprueba y asume las decisiones de producto, arquitectura, seguridad y calidad.

## 11.2 Uso de IA dentro del producto

El LLM será un copiloto de orientación, no un terapeuta digital autónomo.

### Acciones permitidas

- Explicar en lenguaje claro el significado general y los límites de los resultados orientativos; la explicación individual pertenece al motor local.
- Responder preguntas sobre CampusMente y el flujo presencial aprobado.
- Guiar la preparación de una primera consulta.
- Ofrecer estructura y ejemplos generales de motivos y preguntas; las preocupaciones personales se redactan y guardan en la ficha privada local.
- Sugerir recursos de la biblioteca validada.
- Generar borradores generales editables para la ficha; el estudiante completa su contenido privado y selecciona posteriormente qué compartir mediante QR.

### Acciones prohibidas

- Emitir diagnósticos.
- Prescribir medicamentos o tratamientos.
- Afirmar que una persona está o no está en riesgo clínico.
- Gestionar una crisis como única respuesta.
- Desincentivar la consulta profesional.
- Revelar datos de otros usuarios.
- Ejecutar acciones privilegiadas en nombre de un usuario.

## 11.3 Arquitectura conceptual de seguridad del LLM

```text
Mensaje del estudiante
        ↓
Validación y filtro de entrada
        ↓
Detector de señales críticas basado en reglas
        ↓
Si existe crisis: protocolo fijo y ayuda humana
Si no existe crisis:
        ↓
Recuperación RAG desde contenido aprobado
        ↓
Prompt de sistema restrictivo
        ↓
LLM
        ↓
Filtro de salida y validación
        ↓
Respuesta segura al estudiante
        ↓
Registro técnico/auditoría mínima
```

## 11.4 Riesgos a controlar

- Inyección de prompts.
- Respuestas fuera del alcance clínico permitido.
- Alucinaciones o información no respaldada.
- Divulgación de información sensible.
- Dependencia excesiva del estudiante en el chatbot.
- Sesgo, lenguaje estigmatizante o recomendaciones inadecuadas.
- Uso de datos reales para entrenamiento sin consentimiento.

---

# 12. Privacidad, seguridad y ética

## 12.1 Datos sensibles

Las respuestas relacionadas con salud mental deben tratarse como datos sensibles. Se aplicarán principios de minimización, finalidad específica, consentimiento, control de acceso y trazabilidad.

## 12.2 Controles mínimos

- Cifrado de datos en tránsito mediante HTTPS/TLS.
- Cifrado o protección adecuada de datos almacenados.
- Control de acceso basado en roles.
- Contraseñas almacenadas mediante hash seguro.
- Tokens de sesión seguros y caducidad de sesión.
- Pases QR con tokens aleatorios, temporales y no reutilizables cuando sea posible.
- Registro de acceso de psicólogos a pases QR.
- Separación entre datos de identidad y datos de evaluación cuando la arquitectura lo permita.
- Prohibición de almacenar secretos en código fuente.
- Uso de variables de entorno para claves y credenciales.
- Uso de datos exclusivamente sintéticos en desarrollo y pruebas.

## 12.3 Privacidad del QR

El QR no debe incluir datos psicológicos en texto plano. Solo debe contener un identificador o token que permita recuperar el resumen autorizado desde el servidor tras autenticar al psicólogo.

## 12.4 Límites éticos

- El contenido debe revisarse por profesionales antes de uso real.
- No se debe usar el sistema como sustituto de atención en emergencia.
- Los contactos de crisis deben ser verificados con la UNSCH antes de publicar.
- El estudiante debe recibir información clara sobre los límites del sistema.
- No se debe utilizar información del estudiante para entrenar modelos sin consentimiento explícito y autorización institucional correspondiente.

---

# 13. Requisitos de calidad preliminares

| Atributo | Objetivo preliminar | Ejemplo de escenario |
|---|---|---|
| **Privacidad** | Compartir únicamente datos autorizados por el estudiante. | Un psicólogo consulta un QR y ve solo los campos que el estudiante aprobó. |
| **Seguridad** | Proteger cuentas, pases QR y datos sensibles. | Un QR caducado o revocado no permite recuperar información. |
| **Usabilidad** | Permitir completar la evaluación sin conocimientos técnicos. | Un estudiante completa PHQ-9 y GAD-7 desde un navegador móvil en menos de 10 minutos. |
| **Accesibilidad** | Ofrecer una experiencia comprensible y navegable. | El simulador puede utilizarse por teclado y presenta texto claro. |
| **Explicabilidad** | Justificar recomendaciones del motor de reglas. | El sistema indica que recomienda una evaluación profesional por el nivel orientativo obtenido. |
| **Disponibilidad** | Priorizar módulos de crisis y recursos críticos. | Si el LLM falla, el acceso a recursos y al protocolo de crisis continúa disponible. |
| **Modificabilidad** | Permitir actualizar reglas y contenido sin reescribir todo el sistema. | Un revisor clínico cambia una regla parametrizada mediante configuración aprobada. |
| **Auditabilidad** | Mantener trazabilidad de acciones críticas. | Se registra quién consultó un pase QR, cuándo y con qué resultado. |
| **Confiabilidad** | Evitar errores de cálculo en cuestionarios. | Pruebas unitarias validan puntajes mínimos, máximos y respuestas incompletas. |

---

# 14. Métricas de éxito

Las métricas iniciales permitirán evaluar uso y funcionamiento del sistema, sin convertirlas en métricas clínicas concluyentes.

| Métrica | Descripción |
|---|---|
| Evaluaciones iniciadas | Cantidad de evaluaciones que los usuarios comienzan. |
| Evaluaciones completadas | Cantidad y porcentaje de evaluaciones finalizadas. |
| Uso del simulador | Porcentaje de estudiantes que revisa el recorrido de primera visita. |
| Fichas preparadas | Cantidad de fichas de preparación creadas o editadas. |
| Pases QR generados | Cantidad de pases voluntarios creados. |
| Pases QR consultados | Cantidad de pases efectivamente consultados por psicólogos autorizados. |
| Uso de recursos | Recursos de biblioteca consultados y completados. |
| Uso del copiloto | Sesiones, tareas iniciadas y respuestas bloqueadas por seguridad. |
| Eventos críticos en pruebas | Porcentaje de escenarios de riesgo correctamente interceptados en pruebas. |
| Satisfacción de usuario | Percepción de utilidad, claridad y facilidad de uso mediante encuesta breve. |
| Tiempo de tarea | Tiempo para completar evaluación, usar simulador y generar QR. |

---

# 15. Fase 2 y evolución futura

Los siguientes componentes se documentan como evolución, pero no forman parte de la Fase 1:

## 15.1 Radar de Bienestar Adaptativo

Microevaluaciones voluntarias y periódicas para registrar ánimo, estrés, sueño, concentración y apoyo social. Permitirá detectar cambios longitudinales y mostrar tendencias personales explicables.

## 15.2 Intervenciones justo a tiempo

Recomendaciones breves y contextuales ante patrones voluntariamente registrados, como estrés elevado antes de evaluaciones, sueño bajo o concentración reducida.

## 15.3 Calendario de presión académica

Registro manual o integración futura de fechas de exámenes, prácticas, exposiciones y entregas para relacionar carga académica con bienestar reportado.

## 15.4 Aplicación móvil

Aplicación nativa con notificaciones y mejor experiencia de seguimiento, solo después de validar adecuadamente la Fase 1 web.

## 15.5 Analítica longitudinal y modelos explicables

Modelos de predicción o clasificación solo con aprobación clínica, evaluación de sesgo, consentimiento y explicabilidad suficiente.

## 15.6 Apoyo entre pares moderado

Espacios de apoyo entre estudiantes únicamente si existe capacitación, moderación y supervisión profesional formal.

---

# 16. Supuestos, restricciones y riesgos

## 16.1 Supuestos

- La UNSCH cuenta con un servicio presencial de psicología y un flujo manual de atención.
- Los psicólogos o responsables institucionales podrán revisar contenido, mensajes críticos y rutas de ayuda antes de un piloto real.
- El estudiante continuará realizando el registro presencial obligatorio para acceder al servicio.
- El proyecto se desarrollará como una aplicación web en su primera fase.
- La arquitectura deberá permitir integrar o reemplazar componentes futuros sin afectar el núcleo de detección y orientación.

## 16.2 Restricciones

- No existe una agenda digital institucional que CampusMente pueda reemplazar o integrar en la Fase 1.
- El acceso al servicio se realiza manualmente y según orden de llegada.
- Los datos de salud mental requieren controles reforzados de seguridad y privacidad.
- El proyecto no cuenta inicialmente con autorización para operar como sistema clínico institucional.
- Los datos de emergencia y protocolos específicos deben validarse antes de su implementación.

## 16.3 Riesgos

| Riesgo | Impacto | Estrategia inicial de mitigación |
|---|---|---|
| Contenido clínico incorrecto o no actualizado | Alto | Revisión y aprobación profesional; versionado de contenido. |
| Respuesta inadecuada del LLM | Alto | RAG, restricciones, filtros, pruebas de seguridad y límites de alcance. |
| Uso del sistema en una crisis sin ayuda humana | Alto | Protocolo independiente, mensajes fijos y contactos validados. |
| Divulgación de datos sensibles | Alto | RBAC, cifrado, minimización de datos, auditoría y QR con token. |
| Baja adopción de estudiantes | Medio | UX simple, simulador útil, lenguaje no estigmatizante y validación con usuarios. |
| Información institucional incompleta | Medio | Validar el flujo, ubicación, horarios y contactos con responsables. |
| Dependencia del proveedor LLM | Medio | Diseñar un adaptador de proveedor y mantener funcionalidades básicas sin LLM. |
| Sesgo o estigmatización | Medio | Revisión del lenguaje, pruebas con casos diversos y contenido validado. |

---

# 17. Criterios de aceptación de esta visión

Esta definición se considerará aprobada como línea base cuando se confirme que:

- [ ] El nombre del proyecto es **CampusMente**.
- [ ] El contexto institucional corresponde a la UNSCH.
- [ ] El curso es Arquitectura de Software.
- [ ] El proyecto es individual y su autor es Jose Yaranga.
- [ ] La Fase 1 es una aplicación web funcional.
- [ ] CampusMente detecta señales orientativas, pero no diagnostica.
- [ ] CampusMente no agenda ni modifica el flujo manual de atención de la universidad.
- [ ] El flujo presencial obligatorio se mantiene: encargado → enfermería/triaje → psicología.
- [ ] El LLM es un copiloto restringido y no un terapeuta autónomo.
- [ ] El simulador de primera visita y el pase QR voluntario son diferenciadores incluidos.
- [ ] El QR comparte únicamente información seleccionada y autorizada por el estudiante.
- [ ] Los módulos de seguimiento longitudinal se reservan para Fase 2.
- [ ] La documentación posterior se derivará de esta línea base.

---

# 18. Glosario

| Término | Definición |
|---|---|
| **PHQ-9** | Cuestionario de nueve ítems usado para identificar y medir la frecuencia de síntomas depresivos. |
| **GAD-7** | Cuestionario de siete ítems usado para identificar y medir severidad de síntomas de ansiedad generalizada. |
| **Detección** | Identificación orientativa de señales que pueden requerir una evaluación profesional. |
| **Diagnóstico** | Determinación clínica realizada por un profesional competente tras una evaluación integral. |
| **Triaje** | Proceso de valoración inicial que ayuda a priorizar o direccionar la atención. |
| **LLM** | Modelo de lenguaje de gran escala capaz de generar texto. |
| **RAG** | Recuperación aumentada por generación; técnica que proporciona al LLM información desde una base de conocimiento antes de responder. |
| **QR** | Código bidimensional que, en CampusMente, representa un token temporal de acceso a un resumen autorizado. |
| **Token** | Identificador aleatorio usado para autorizar o localizar una operación sin incluir datos sensibles visibles. |
| **RBAC** | Control de acceso basado en roles. |
| **Auditoría** | Registro de eventos relevantes para trazabilidad, seguridad y revisión posterior. |
| **AI-first** | Enfoque de desarrollo en el que se usan herramientas de IA en todo el ciclo, bajo supervisión y validación humana. |
| **Crisis** | Situación que puede requerir ayuda humana inmediata y que no debe ser gestionada exclusivamente por un sistema automatizado. |

---

# 19. Siguiente documento

Una vez aprobada esta visión, el siguiente entregable será:

> **02-requisitos-funcionales-campusmente.md**

Este documento detallará cada requisito funcional por módulo, incluyendo identificador, prioridad, descripción, actores, precondiciones, flujo principal, flujos alternos, reglas de negocio y criterios de aceptación.


---

# Decisiones de alcance y evidencia

La evaluación es opcional para acceder a recursos, simulador, ficha o QR. Un pase sin evaluación no contiene nivel orientativo. La baja afluencia al servicio y sus posibles causas se documentan como observaciones e hipótesis por contrastar, no como resultados demostrados. El historial de evaluaciones pertenece a Fase 1; radar adaptativo, tendencias longitudinales e intervenciones justo a tiempo conservan su ubicación en Fase 2.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-01 | CORREGIDO_DOCUMENTALMENTE | Crear router, precedencia y primer bloque; preserva AGENTS del harness. |
| AUD-03 | CORREGIDO_DOCUMENTALMENTE | Registrar consolidación 1.2 y procedencia, sin atribuir aprobación al autor. |
| AUD-35 | CORREGIDO_DOCUMENTALMENTE | Indicador operativo autodeclarado por profesional, sin causalidad ni validación institucional implícita. |
| AUD-36 | PENDIENTE_VALIDACION | Tareas VAL reales separadas; no inventar firma/revisor/licencia ni publicar para piloto con sintéticos. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
