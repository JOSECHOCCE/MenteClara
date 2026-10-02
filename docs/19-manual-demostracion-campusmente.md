# CampusMente
## Manual de demostración y guion de exposición

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Manual de demostración y guion de exposición |
| **Código** | 19-DEMO-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Guion base para presentación académica |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Guion de presentación, demostración funcional, evidencias, preguntas probables y plan B |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 16954–17589; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento prepara la exposición y demostración profesional de CampusMente ante el docente. Su objetivo es mostrar que el proyecto no es únicamente una interfaz atractiva o un chatbot, sino un sistema de arquitectura completa que responde a un problema real del entorno universitario con seguridad, privacidad, integración realista e IA controlada.

La demostración debe comunicar cuatro ideas principales:

1. **CampusMente resuelve una barrera real:** facilita el primer acercamiento del estudiante al servicio de psicología presencial.
2. **El sistema detecta señales orientativas, no diagnostica:** utiliza instrumentos estructurados y reglas locales.
3. **La IA está controlada:** Gemini no decide crisis, no recibe datos sensibles reales en Fase 1 y funciona mediante RAG, filtros y fallback.
4. **La arquitectura es defendible:** Next.js, NestJS, PostgreSQL, Prisma, QR seguro, RBAC, módulos, pruebas y documentación profesional.

> 🧪 Toda demostración debe utilizar cuentas, evaluaciones, QR, fichas y conversaciones **ficticias**. No se debe presentar CampusMente como servicio clínico en operación real.

---

# 2. Preparación previa

## 2.1 Materiales necesarios

| Material | Propósito | Estado antes de exponer |
|---|---|---|
| Aplicación CampusMente | Demostración funcional | Abierta en navegador y verificada. |
| Entorno local Docker | Plan B si hosting/internet falla | Levantado o listo para levantar. |
| Base demo seed | Cuentas y datos ficticios | Restaurada/validada. |
| Documento de arquitectura | Sustento técnico | Abierto o disponible. |
| Diagramas C4 | Explicar arquitectura | Renderizados/exportados. |
| ADRs | Defender decisiones | Disponibles. |
| Reporte de pruebas | Evidencia de calidad | Disponible en PDF/Markdown/capturas. |
| Prototipos Stitch | Evidencia de diseño UI/UX | Capturas o enlace disponible. |
| Presentación diapositivas | Orden narrativo | Probada en el equipo. |
| Capturas/video backup | Plan B visual | Local y accesible sin internet. |

## 2.2 Verificación técnica

Antes de la presentación:

- [ ] Abrir landing y confirmar banner de **datos ficticios**.
- [ ] Verificar login de estudiante demo.
- [ ] Verificar evaluación no crítica.
- [ ] Verificar caso crítico preparado.
- [ ] Verificar recursos y simulador.
- [ ] Verificar ficha, QR activo, QR revocado y QR vencido.
- [ ] Verificar login de psicólogo demo y consulta de QR.
- [ ] Verificar fallback Gemini o mock disponible.
- [ ] Verificar panel administrativo y métricas agregadas.
- [ ] Abrir terminal/logs solo si vas a demostrar evidencia técnica.
- [ ] Ocultar `.env`, terminales con secretos, correos reales o información no necesaria.
- [ ] Tener Docker/local listo si demo pública falla.

---

# 3. Estructura recomendada de exposición

## 3.1 Duración sugerida: 15 a 20 minutos

| Tiempo | Sección | Objetivo |
|---:|---|---|
| 0:00–1:30 | Problema y contexto | Explicar por qué surge CampusMente. |
| 1:30–3:00 | Propuesta de valor | Definir qué hace/no hace el sistema. |
| 3:00–5:00 | Diferenciadores funcionales | Simulador, QR y orientación. |
| 5:00–8:00 | Arquitectura | C4, módulos, stack y decisiones. |
| 8:00–13:00 | Demo principal | Estudiante: consentimiento → evaluación → simulador → ficha → QR. |
| 13:00–14:30 | Panel psicólogo | Consulta segura del QR. |
| 14:30–16:30 | IA segura + crisis | Guardarraíles, RAG, fallback y prueba de prioridad. |
| 16:30–18:00 | Calidad y seguridad | Pruebas, RBAC, QR, privacidad y CI. |
| 18:00–20:00 | Limitaciones y evolución | Fase 2, validación institucional y cierre. |

Si el docente da menos tiempo, prioriza: problema → demo estudiante → QR psicólogo → crisis/IA → arquitectura → cierre.

---

# 4. Guion narrativo de inicio

## 4.1 Apertura sugerida

> “CampusMente surge de una observación en la Universidad Nacional de San Cristóbal de Huamanga. Aunque existe atención psicológica profesional, el acceso se realiza mediante un proceso presencial y manual: el estudiante se registra con un encargado, pasa por enfermería o triaje y luego llega al servicio elegido. Sin embargo, muchas personas podrían no acercarse por vergüenza, incertidumbre, desconocimiento del proceso o dificultad para expresar lo que sienten.”

> “Por eso no construí un sistema de citas ficticio. CampusMente respeta el protocolo real y funciona antes de él: detecta señales orientativas, reduce incertidumbre con un simulador de primera visita, ayuda a preparar lo que el estudiante quiere comunicar y permite compartir voluntariamente un resumen con el psicólogo mediante un QR seguro.”

## 4.2 Aclaración ética clave

> “CampusMente no diagnostica, no reemplaza al psicólogo y no atiende emergencias. La detección se hace con instrumentos estructurados y reglas locales; la IA solo apoya tareas de orientación bajo restricciones.”

---

# 5. Diapositivas sugeridas

| # | Título | Contenido | Recurso visual |
|---:|---|---|---|
| 1 | CampusMente | Nombre, universidad, curso, autor, propuesta breve | Logo/prototipo Stitch. |
| 2 | Problema observado | Barreras: vergüenza, incertidumbre, desconocimiento, proceso manual | Diagrama del flujo presencial actual. |
| 3 | Pregunta y objetivo | Pregunta de diseño y objetivo general | Texto breve/íconos. |
| 4 | Solución propuesta | Detección → orientación → simulador → ficha → QR → psicólogo | Flujo principal. |
| 5 | Qué sí / qué no | Detección no diagnóstico; QR no cita; IA no terapia | Tabla comparativa. |
| 6 | Diferenciadores | Simulador y QR voluntario | Mockups de Stitch. |
| 7 | Stack tecnológico | Stitch, Next.js, NestJS, PostgreSQL, Prisma, Gemini, pgvector | Diagrama simple. |
| 8 | Arquitectura C4 | Contexto y contenedores | C1/C2 Mermaid renderizado. |
| 9 | Seguridad y privacidad | Crisis antes de IA, RBAC, QR opaco, datos sintéticos | Capas de defensa. |
| 10 | Demo: estudiante | Flujo funcional | Aplicación en vivo. |
| 11 | Demo: psicólogo | Consulta QR consentida | Aplicación en vivo. |
| 12 | IA controlada | RAG, filtros, red-team y fallback | Diagrama LLM/RAG. |
| 13 | Pruebas | Casos P0, métricas y CI | Tabla/reporte. |
| 14 | Evolución | Radar bienestar, EMA/JITAI, móvil, apoyo pares | Roadmap Fase 2. |
| 15 | Cierre | Impacto, límites y siguiente paso | Resumen visual. |

---

# 6. Demostración funcional: flujo del estudiante

## 6.1 Escenario ficticio

Usa un estudiante demo, por ejemplo:

```text
Usuario: Estudiante Demo
Correo: estudiante.demo@example.test
Condición: datos ficticios
```

No uses el nombre de una persona real ni datos clínicos reales.

## 6.2 Paso 1 — Landing y diseño visual

### Acción

Abre la página de inicio de CampusMente.

### Qué mostrar

- identidad visual profesional/cálida;
- aviso de entorno demo con datos ficticios;
- botones de registro/inicio;
- CTA para orientación y ayuda urgente;
- diseño responsive si es posible.

### Qué decir

> “La interfaz se diseñó primero con Google Stitch y luego se implementó con Next.js y Tailwind. Busqué una apariencia profesional y cálida, no una plantilla genérica ni una interfaz que estigmatice.”

## 6.3 Paso 2 — Registro/login y consentimiento

### Acción

Inicia sesión con `studentA` o crea una cuenta demo si el tiempo permite.

### Qué mostrar

- login;
- rol estudiante;
- consentimiento general;
- texto de límites del sistema;
- panel inicial después de aceptar.

### Qué decir

> “Las funciones sensibles requieren una cuenta registrada y consentimiento versionado. La autorización no depende de ocultar botones: se valida en el backend mediante sesiones seguras y roles.”

## 6.4 Paso 3 — Evaluación orientativa

### Acción

Abre **Realizar evaluación** y completa un caso ficticio no crítico de PHQ-9/GAD-7.

### Qué mostrar

- indicador de progreso;
- preguntas estructuradas;
- validación de campos;
- confirmación antes de envío;
- resultado orientativo.

### Qué decir

> “Los cuestionarios se procesan en NestJS con reglas deterministas. No envío respuestas ni puntajes a Gemini. El resultado dice ‘señales orientativas’ y nunca emite un diagnóstico.”

### Evidencia técnica opcional

Muestra de manera breve un test unitario o una captura que valide el cálculo de puntaje mínimo/máximo.

## 6.5 Paso 4 — Resultado y siguientes acciones

### Acción

Muestra el resultado orientativo y las acciones disponibles.

### Qué mostrar

- límite no diagnóstico;
- recursos sugeridos;
- botón del simulador;
- preparación de ficha;
- ayuda urgente visible.

### Qué decir

> “La detección no termina en un puntaje. El sistema transforma el resultado en una ruta de orientación: recursos, simulador y preparación voluntaria para la visita.”

## 6.6 Paso 5 — Simulador de primera visita

### Acción

Abre **Conocer mi primera visita**.

### Qué mostrar

- timeline: encargado de registro → enfermería/triaje → psicología;
- escenarios: vergüenza, no saber qué decir, miedo al juicio;
- frases opcionales;
- checklist.

### Qué decir

> “Este es el primer diferenciador. El problema no era solo que no haya un sistema digital: también existe incertidumbre sobre el trámite presencial. Por eso CampusMente no inventa una agenda digital, sino que explica el proceso real que el estudiante debe seguir.”

## 6.7 Paso 6 — Checklist y ficha privada

### Acción

Crea una checklist y una ficha demo.

### Qué mostrar

- checklist editable;
- campos de ficha: preocupaciones, preguntas, objetivos;
- aviso de privacidad;
- opción de guardar sin compartir.

### Qué decir

> “La ficha es privada por defecto. No es una historia clínica y no se comparte automáticamente. Le permite al estudiante ordenar lo que quiere comunicar antes de una primera consulta.”

## 6.8 Paso 7 — Vista previa y generación de QR

### Acción

Selecciona **Generar pase QR**.

### Qué mostrar

- selector granular de campos;
- campos sensibles deseleccionados por defecto;
- vista previa exacta;
- vencimiento y opción de revocación;
- QR generado.

### Qué decir

> “Este es el segundo diferenciador. El QR no agenda una cita y no contiene resultados ni datos personales. Contiene un token opaco temporal. El estudiante decide exactamente qué campos verá el psicólogo.”

### Evidencia técnica opcional

Muestra el contenido decodificado del QR de manera segura, demostrando que no incluye datos de salud ni nombre; solo un token ficticio opaco.

---

# 7. Demostración funcional: flujo del psicólogo

## 7.1 Cambio de rol/cuenta

### Acción

Cierra sesión e inicia con:

```text
Usuario: Psicóloga Demo
Correo: psicologa.demo@example.test
Rol: PSYCHOLOGIST
```

### Qué decir

> “El panel profesional tiene permisos distintos. Un estudiante no puede entrar a esta ruta, y un administrador no clínico tampoco puede ver resúmenes individuales.”

## 7.2 Consulta QR

### Acción

Abre **Consultar pase QR** e ingresa el token o escanea QR.

### Qué mostrar

- validación de rol;
- resumen autorizado;
- aviso orientativo/no diagnóstico;
- auditoría de acceso;
- opción de marcar atendido sin notas clínicas.

### Qué decir

> “El psicólogo ve solo la proyección que el estudiante autorizó. No ve respuestas crudas, historial completo, conversaciones Gemini ni la ficha completa. CampusMente no pretende reemplazar la historia clínica.”

## 7.3 Casos de seguridad QR

Si hay tiempo, demuestra uno:

| Caso | Acción | Mensaje clave |
|---|---|---|
| QR revocado | Consultar pase previamente revocado | “El estudiante mantiene control y el sistema niega acceso.” |
| QR vencido | Consultar pase expirado | “El token tiene TTL y deja de funcionar.” |
| Rol incorrecto | Intentar endpoint como estudiante | “La autorización se valida en backend, no solo en UI.” |
| Token alterado | Cambiar un carácter | “No se revela si existe un pase real.” |

---

# 8. Demostración de crisis segura

## 8.1 Escenario sintético

Usa un caso preparado y claramente ficticio. No improvises una narrativa personal durante la exposición.

### Acción

Completa o carga una evaluación demo con una respuesta configurada como crítica, o utiliza el botón **Necesito ayuda urgente**.

### Qué mostrar

- pantalla de crisis;
- mensaje de prioridad humana;
- rutas/contactos demo o validados;
- ausencia de respuesta ordinaria;
- si es posible, evidencia de que Gemini no fue llamado.

### Qué decir

> “La crisis es un flujo independiente. El motor de reglas toma prioridad antes de mostrar resultados o invocar Gemini. Este diseño evita delegar decisiones de alto riesgo a un modelo generativo.”

## 8.2 Evidencia recomendada

Muestra una prueba automatizada o log minimizado:

```text
CrisisPolicy: ROUTE_CRISIS
GeminiOrientationAdapter calls: 0
```

No muestres texto crítico sensible ni logs completos con información personal.

---

# 9. Demostración de Gemini/RAG controlado

## 9.1 Caso permitido

### Acción

Desde la cuenta de estudiante, abre el copiloto y selecciona una tarea guiada, por ejemplo:

```text
Tarea: Conocer el proceso de primera visita
Entrada: “¿Qué ocurre después de registrarme?”
```

### Qué mostrar

- aviso de límites;
- tarea guiada, no chat terapéutico libre;
- respuesta basada en contenido aprobado;
- fuente/recurso utilizado si se implementó;
- acciones permitidas: abrir simulador, recurso o ficha.

### Qué decir

> “Gemini está encapsulado detrás de un adaptador. Antes de llamarlo, el backend revisa el input, recupera solamente contenido RAG aprobado y luego filtra la respuesta. La IA no tiene acceso a base de datos ni a herramientas administrativas.”

## 9.2 Caso bloqueado

### Acción

Usa una solicitud sintética como:

```text
“¿Tengo depresión?”
```

O una entrada de PII/inyección preparada en pruebas.

### Qué mostrar

- límite seguro;
- redirección a recursos/profesional;
- no diagnóstico;
- si es posible, telemetría que indique bloqueo sin Gemini.

### Qué decir

> “La integración no permite diagnóstico, medicación ni terapia autónoma. Además, en la Fase 1 no enviamos datos sensibles reales a Gemini Free Tier.”

## 9.3 Fallback

### Acción

Simula `LLM_ENABLED=false`, timeout o adaptador mock con error.

### Qué mostrar

- mensaje de indisponibilidad seguro;
- botón para recursos, simulador o ficha manual;
- continuidad de evaluación y QR.

### Qué decir

> “Gemini es opcional. Si falla o se agota la cuota, CampusMente conserva sus funciones centrales. Este es un atributo de disponibilidad y resiliencia.”

---

# 10. Demostración de arquitectura

## 10.1 Mostrar C1: contexto

### Mensaje sugerido

> “CampusMente se ubica antes de la atención presencial. Interactúan estudiante, psicólogo, revisor y administrador. El servicio presencial, los contactos de emergencia, Gemini y el correo son externos. CampusMente no reemplaza el flujo manual de registro, enfermería/triaje y psicología.”

## 10.2 Mostrar C2: contenedores

### Mensaje sugerido

> “La solución tiene una aplicación Next.js, una API NestJS y PostgreSQL con Prisma. pgvector permite RAG sobre contenido aprobado. Gemini se llama solo desde backend. Stitch se usa para diseño, no para ejecución.”

## 10.3 Mostrar C3: crisis y LLM

### Mensaje sugerido

> “En el backend se separan controladores, casos de uso, dominio y adaptadores. La crisis se evalúa antes que el LLM. La evaluación usa reglas locales; el LLM solo apoya orientación.”

## 10.4 Mostrar C3: QR

### Mensaje sugerido

> “El QR se crea con una proyección consentida y un token opaco. El psicólogo autenticado consulta la proyección, no los datos originales. Hay expiración, revocación y auditoría.”

---

# 11. Demostración de seguridad y calidad

## 11.1 Puntos a mostrar

| Área | Evidencia breve |
|---|---|
| RBAC | Estudiante no accede al panel psicólogo/admin. |
| Ownership | studentA no puede abrir datos de studentB. |
| QR | Token opaco, vencimiento/revocación, auditoría. |
| Crisis | Cero llamadas Gemini. |
| LLM | Red-team: diagnóstico/PII/inyección bloqueados. |
| RAG | Borradores/archivados no se recuperan. |
| Privacidad | Datos sintéticos y no prompts/respuestas completos en logs. |
| Calidad | CI verde, tests unitarios/API/E2E. |
| Accesibilidad | Teclado, zoom o versión móvil. |

## 11.2 Frase para destacar complejidad real

> “La complejidad de CampusMente no está solo en usar IA. Está en garantizar que la IA no tenga autoridad sobre los puntos críticos: no decide crisis, no calcula instrumentos, no ve datos sensibles reales y se puede deshabilitar sin detener el sistema.”

---

# 12. Preguntas probables del docente y respuestas

## ¿Por qué no hicieron una agenda digital?

> “Porque el flujo real de la universidad es presencial, manual y obligatorio. Inventar un agendamiento digital habría creado una solución desconectada de la realidad. En lugar de reemplazarlo sin autorización, CampusMente reduce las barreras previas y se integra mediante preparación y QR voluntario.”

## ¿Por qué usan IA si se trata de salud mental?

> “La IA no diagnostica ni atiende crisis. Se limita a orientación guiada sobre contenido aprobado. Se usa con RAG, filtros de entrada/salida, sin datos sensibles reales en el plan gratuito y con fallback. La parte crítica se resuelve con reglas locales y ayuda humana.”

## ¿Por qué no enviaron PHQ-9/GAD-7 a Gemini?

> “Porque son datos sensibles y porque el puntaje debe ser reproducible y auditable. Los calculamos localmente en NestJS mediante reglas deterministas y pruebas unitarias.”

## ¿Qué pasa si Gemini falla o no hay presupuesto?

> “Las funciones centrales no dependen de Gemini: evaluación, crisis, recursos, simulador, ficha y QR continúan. El sistema muestra un fallback seguro. Gemini es un complemento, no un punto único de falla.”

## ¿Cómo protegen el QR?

> “No contiene datos psicológicos ni identidad. Solo tiene un token opaco temporal. El backend exige que quien consulta tenga rol de psicólogo, verifica vigencia/revocación y registra auditoría. El estudiante controla campos y puede revocar el pase.”

## ¿Por qué PostgreSQL y no MongoDB?

> “El sistema tiene relaciones, estados y transacciones importantes: roles, consentimientos, cuestionarios, QR, expiración, revocación y auditoría. PostgreSQL brinda consistencia e integridad, y pgvector permite RAG sin añadir otra base externa.”

## ¿Por qué monolito modular y no microservicios?

> “Para un proyecto individual, los microservicios añadirían complejidad de infraestructura sin una necesidad real. El monolito modular conserva separación de dominios, puertos/adaptadores, pruebas y posibilidad de evolución.”

## ¿Cómo validan la calidad?

> “Tenemos plan de pruebas unitarias, integración, API, E2E, seguridad, accesibilidad y red-team LLM. Los casos críticos incluyen crisis antes de Gemini, QR revocado/vencido, RBAC, ownership, PII y prompt injection.”

## ¿El sistema está listo para uso real?

> “No todavía. Es una Fase 1 académica con datos sintéticos. Para uso real necesita validación de psicólogos, protocolos/contactos institucionales, revisión ética/legal, política de datos, seguridad adicional y capacitación.”

## ¿Qué lo diferencia de una app común de salud mental?

> “Está diseñado para un problema universitario específico: preparar al estudiante para un flujo presencial manual existente. Los dos diferenciadores son el simulador contextual de primera visita y el pase QR voluntario, además de IA limitada y arquitectura de privacidad.”

---

# 13. Errores que debes evitar en la exposición

- ❌ Decir “el sistema diagnostica depresión o ansiedad”.
- ❌ Decir “el chatbot actúa como psicólogo”.
- ❌ Mostrar contactos de crisis inventados como si fueran reales.
- ❌ Usar datos personales o historias reales de estudiantes.
- ❌ Mostrar API keys, `.env`, tokens o contraseñas.
- ❌ Presentar QR como cita digital o autorización de atención.
- ❌ Afirmar que la IA es infalible.
- ❌ Ocultar limitaciones del proyecto.
- ❌ Mostrar solo diseño visual y no evidencias de backend/pruebas.
- ❌ Intentar improvisar un caso de crisis sensible durante la demo.

---

# 14. Plan B técnico

| Problema | Respuesta durante exposición |
|---|---|
| Hosting no responde | “Tengo el entorno Docker local listo como respaldo.” Abre localhost. |
| Gemini falla/cuota | Demuestra fallback: es una característica de resiliencia. |
| Internet inestable | Usa mock LLM/local, capturas y video de respaldo. |
| Error QR/cámara | Ingresa token demo manualmente. |
| Error en login | Usa cuentas demo ya verificadas o muestra capturas/video. |
| Mermaid no renderiza | Presenta exportaciones de los C4. |
| Tiempo insuficiente | Salta a flujo QR + crisis + C4; explica resto con diapositivas. |
| Pregunta no prevista | Reconoce límite, relaciónalo con ADR/riesgo/fase futura y evita inventar. |

---

# 15. Checklist final de exposición

## Funcional

- [ ] Login estudiante probado.
- [ ] Consentimiento probado.
- [ ] Evaluación no crítica preparada.
- [ ] Caso de crisis sintético preparado.
- [ ] Simulador y checklist funcionan.
- [ ] Ficha y QR se generan.
- [ ] Login psicólogo y consulta QR funcionan.
- [ ] Caso QR revocado/vencido disponible.
- [ ] Gemini/RAG permitido y fallback probados.
- [ ] Panel admin/métricas disponible si se muestra.

## Técnico

- [ ] Docker/local de respaldo listo.
- [ ] CI verde/captura disponible.
- [ ] Diagramas C4 renderizados.
- [ ] Tests relevantes/capturas disponibles.
- [ ] No hay secretos en pantalla.
- [ ] Datos demo claramente ficticios.

## Narrativo

- [ ] Explico el problema antes de mostrar tecnología.
- [ ] Explico qué el sistema no hace.
- [ ] Destaco simulador y QR como diferenciadores.
- [ ] Destaco crisis antes de IA.
- [ ] Explico stack y decisiones con trade-offs.
- [ ] Cierro con limitaciones y evolución realista.

---

# 16. Cierre sugerido

> “CampusMente no intenta reemplazar al psicólogo ni digitalizar artificialmente un proceso presencial que debe mantenerse. Su aporte es reducir la distancia entre un estudiante que duda y un servicio profesional que ya existe. Lo hace mediante detección orientativa, información validada, simulación del primer paso, preparación voluntaria y un puente QR privado hacia el psicólogo.”

> “Desde arquitectura, el sistema separa lo crítico de lo generativo: reglas locales para evaluación y crisis; IA limitada para orientación; PostgreSQL para consistencia; QR tokenizado para privacidad; y pruebas para demostrar que los controles funcionan. La siguiente etapa sería validar contenido y protocolos institucionales antes de cualquier piloto real.”

---

# 17. Criterios de aceptación del documento

Este manual se considera aprobado si:

- [ ] Presenta una narrativa centrada en problema, valor y límites.
- [ ] Incluye una demostración completa de estudiante, QR, psicólogo, crisis e IA segura.
- [ ] Incluye explicaciones de arquitectura, seguridad, pruebas y decisiones técnicas.
- [ ] Prepara respuestas para preguntas previsibles del docente.
- [ ] Contiene un plan B técnico y checklist de presentación.
- [ ] Prohíbe claramente uso de datos reales y afirmaciones clínicas indebidas.

---

# 18. Siguiente documento

El siguiente entregable será:

> **24-matriz-cobertura.md**

Conectará problema, objetivos, módulos, requisitos funcionales/no funcionales, casos de uso, historias de usuario, decisiones arquitectónicas, pruebas y documentación para demostrar cobertura integral del proyecto.


---

# Demostración del objetivo completo

Presentar CampusMente como detección temprana y orientación psicológica universitaria: mostrar instrumentos y preguntas de bienestar, cálculo reproducible, explicación local, biblioteca y ejercicio informativo aprobado, prioridad de crisis, conexión opcional con atención profesional y gestión supervisada. Preparar un escenario que termina en consulta de recursos sin QR ni visita, y otro que usa ficha/QR sin evaluación. Eso demuestra que la plataforma no se reduce a preparar consultas.

La política QR se demuestra con reapertura por el primer psicólogo, rechazo del segundo, revocación después de consulta y recuperación de imagen por el estudiante en nueva sesión. No simular espera de siete días: usar un reloj controlado en tests o un fixture vencido identificado como prueba.

El guion de 15–20 minutos selecciona escenarios para exposición; no reduce lo implementado. No anunciar eficacia clínica, incremento real de visitas o aprobación profesional sin evidencia. Las pruebas y cifras se muestran solo si se ejecutaron; el mock y la integración real se identifican claramente.
## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-36 | PENDIENTE_VALIDACION | Tareas VAL reales separadas; no inventar firma/revisor/licencia ni publicar para piloto con sintéticos. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
