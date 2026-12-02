# CampusMente
## Architecture Decision Records (ADR)

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Registro de decisiones arquitectónicas |
| **Código** | 08-ADR-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Decisiones base de Fase 1 |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Registro inicial de decisiones arquitectónicas de CampusMente |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 11999–12946; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento reúne las decisiones arquitectónicas relevantes de CampusMente en formato **ADR (Architecture Decision Record)**. Un ADR registra una decisión importante, el contexto en que se tomó, las alternativas consideradas, la elección, sus consecuencias y cómo debe validarse.

El propósito es evitar decisiones implícitas, preservar la justificación técnica y facilitar que la arquitectura sea defendible ante el docente. Cada ADR deberá actualizarse o reemplazarse si el contexto cambia de forma sustancial.

## 1.1 Estados de ADR

| Estado | Significado |
|---|---|
| **Aceptado** | Decisión aprobada para Fase 1. |
| **Propuesto** | Decisión aún pendiente de validación o elección concreta. |
| **Reemplazado** | Decisión que ya no aplica porque otro ADR la sustituye. |
| **Rechazado** | Alternativa analizada y descartada. |

## 1.2 Convención

```text
ADR-[NNN]-nombre-corto
```

Ejemplo: `ADR-001-monolito-modular-hexagonal`.

---

# ADR-001 — Adoptar un monolito modular con arquitectura hexagonal

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 06-ARC-CM, 07-C4-CM |

## Contexto

CampusMente es un proyecto individual para el curso de Arquitectura de Software. Debe implementar funciones sensibles y conectadas: autenticación, cuestionarios, reglas de detección, crisis, contenido validado, QR, panel profesional, administración y un copiloto LLM limitado.

La solución necesita demostrar separación de responsabilidades, pruebas, seguridad y evolución futura, pero sin introducir una complejidad operativa desproporcionada.

## Decisión

CampusMente se implementará como un **monolito modular** con una arquitectura interna basada en **puertos y adaptadores (hexagonal)** e inspirada en Clean Architecture.

Cada módulo relevante separará presentación, aplicación, dominio e infraestructura. El dominio dependerá de puertos; los adaptadores concretos implementarán persistencia, Gemini, correo, QR, reloj, tokens y auditoría.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Monolito no modular | Desarrollo inicial rápido | Alto acoplamiento, baja mantenibilidad y poca evidencia de arquitectura | Rechazada |
| Microservicios | Aislamiento y escalamiento independientes | Infraestructura, red, seguridad, despliegue y observabilidad demasiado complejos | Rechazada en Fase 1 |
| Monolito modular + hexagonal | Equilibrio entre estructura, simplicidad y capacidad de prueba | Requiere disciplina de módulos y contratos | **Aceptada** |
| Serverless distribuido por función | Escala bajo demanda | Complejidad de flujos, observabilidad y estado para QR/crisis | Rechazada |

## Consecuencias

### Positivas

- Reduce costo y complejidad de despliegue.
- Permite organizar módulos M01–M10 claramente.
- Aísla Gemini, Prisma, correo y QR mediante puertos.
- Facilita pruebas unitarias del dominio con adaptadores falsos.
- Permite extraer servicios en Fase 2 si aparece una necesidad real.

### Negativas

- Todos los módulos comparten proceso de backend en Fase 1.
- Un error no controlado puede afectar más de una funcionalidad.
- Se requiere evitar dependencias internas indebidas.

## Validación

- Revisar dependencias de módulos antes de integración.
- Verificar que los casos de uso no importen SDKs de infraestructura directamente.
- Probar dominio de evaluación, crisis y QR con repositorios/adaptadores falsos.
- Usar C3 y análisis de código para demostrar separación de capas.

---

# ADR-002 — Usar TypeScript full-stack con Next.js y NestJS

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 06-ARC-CM, 07-C4-CM |

## Contexto

El sistema requiere una interfaz web profesional, responsive y accesible, además de un backend robusto para reglas de detección, crisis, RBAC, QR, auditoría y adaptadores externos. El proyecto será construido con enfoque AI-first, por lo que tipado, contratos claros y coherencia entre capas reducen errores de integración.

## Decisión

Se utilizará **TypeScript** como lenguaje principal en frontend y backend:

```text
Frontend: Next.js + TypeScript + Tailwind CSS
Backend:  NestJS + TypeScript
```

Next.js implementará la aplicación web por roles. NestJS implementará la API, módulos, guards, casos de uso y adaptadores de infraestructura.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| React + Express JavaScript | Simple y ampliamente conocido | Menor estructura y tipado; más riesgo de inconsistencias | Rechazada |
| Next.js full-stack | Menos proyectos y configuración | Menor separación explícita para una arquitectura compleja del curso | Rechazada para Fase 1 |
| Python/Django + React | Maduro y fuerte en backend | Dos lenguajes; menos coherencia para el proyecto AI-first elegido | Rechazada |
| Next.js + NestJS + TypeScript | Tipado end-to-end, modularidad y separación visible | Mayor configuración inicial | **Aceptada** |

## Consecuencias

### Positivas

- Tipos y contratos más consistentes entre cliente y servidor.
- NestJS representa claramente módulos, controladores, guards y servicios.
- Next.js facilita componentes, rutas, responsive design y experiencia web moderna.
- Mejor productividad con herramientas de IA y revisión de código.

### Negativas

- Se deben mantener dos aplicaciones (`web` y `api`).
- Requiere configurar CORS, cookies, entornos y despliegue coordinado.
- Curva de aprendizaje de NestJS, decoradores y TypeScript estricto.

## Validación

- Repositorio monorepo con `apps/web` y `apps/api`.
- Contratos de API documentados y tipados.
- Lint, build y pruebas TypeScript en CI.
- Pruebas E2E desde Next.js hacia NestJS.

---

# ADR-003 — Usar Google Stitch para diseño profesional y Next.js/Tailwind para implementación

| Campo | Valor |
|---|---|
| **Estado** | Reemplazado por ADR-024 (2026-12-02) |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 06-ARC-CM, 07-C4-CM |

## Contexto

CampusMente debe tener una interfaz visual profesional, moderna, cálida, llamativa y no genérica. El proyecto busca reducir incertidumbre y barreras percibidas para buscar apoyo psicológico, por lo que la experiencia visual debe transmitir confianza, calma, claridad y control.

## Decisión

Se utilizará **Google Stitch** para crear prototipos visuales, explorar alternativas y definir el sistema de diseño. Las pantallas aprobadas se implementarán manualmente como componentes reutilizables en **Next.js + Tailwind CSS**.

Stitch no se utilizará en tiempo de ejecución ni manejará información de estudiantes. El código exportado por Stitch no se copiará sin revisión; se refactorizará para garantizar accesibilidad, responsividad, seguridad e integración con la API.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Plantilla dashboard genérica | Rápida | Poco diferenciada, fría y no centrada en el contexto | Rechazada |
| Diseñar directamente en código sin prototipo | Menos herramientas | Mayor retrabajo visual y menor calidad de presentación | Rechazada |
| Figma manual exclusivamente | Muy flexible | Mayor tiempo de diseño para proyecto individual | No seleccionada |
| Stitch + sistema de componentes Next.js/Tailwind | Iteración visual rápida y base profesional | Requiere revisión manual del resultado | **Aceptada** |

## Consecuencias

### Positivas

- Acelera la producción de pantallas de alta fidelidad.
- Permite iterar identidad visual antes de programar.
- Ayuda a presentar un sistema visualmente diferenciador.
- Los componentes Tailwind reutilizables mantienen consistencia.

### Negativas

- Los diseños generados pueden requerir ajustes importantes.
- Puede producir HTML/CSS no alineado con el sistema de componentes real.
- Requiere validar accesibilidad, contraste y semántica.

## Reglas de implementación

- Crear `DESIGN.md` con tokens de color, tipografía, espaciado, estados y componentes.
- Implementar una biblioteca interna `packages/ui`.
- Revisar cada pantalla por teclado, foco, contraste, zoom y móvil.
- Evitar metáforas visuales estigmatizantes o imágenes dramáticas.
- Reservar rojo para crisis/errores críticos; no para resultados ordinarios.

## Validación

- Prototipos Stitch para todos los flujos prioritarios.
- Comparación visual entre prototipo y componente implementado.
- Pruebas responsive y accesibilidad de pantallas principales.
- Revisión de consistencia mediante biblioteca UI.

---

# ADR-004 — Usar PostgreSQL como base de datos principal y Prisma como ORM

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 06-ARC-CM, 07-C4-CM |

## Contexto

CampusMente tiene información relacional y transaccional: usuarios, roles, consentimientos, evaluaciones, resultados, reglas, recursos, revisiones, fichas, pases QR, estados, consultas, auditoría e indicadores agregados. También requiere una ruta para RAG con contenido aprobado.

## Decisión

Se utilizará **PostgreSQL** como única base de datos principal y **Prisma ORM** para esquema, migraciones, cliente tipado, transacciones y datos sintéticos.

Se habilitará `pgvector` dentro de PostgreSQL para la recuperación semántica RAG de contenidos publicados y aprobados.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| SQLite | Muy simple para prototipo local | Limitada para despliegue, concurrencia, roles y pgvector | Rechazada |
| MongoDB | Flexible para documentos | Menor ajuste para consistencia relacional, estados QR y auditoría | Rechazada |
| PostgreSQL sin ORM | Control SQL completo | Más código repetitivo y riesgo de errores manuales | Rechazada |
| PostgreSQL + Prisma + pgvector | Transacciones, relaciones, tipos, migraciones y RAG integrado | Mayor configuración inicial | **Aceptada** |
| Base vectorial separada | Especializada | Nueva infraestructura y costos/operación adicionales | Rechazada para Fase 1 |

## Consecuencias

### Positivas

- Consistencia para creación/revocación/consulta QR.
- Integridad referencial de roles, consentimientos y recursos.
- Migraciones reproducibles y datos seed para demo.
- Posibilidad de RAG sin añadir otro servicio externo.

### Negativas

- Requiere configurar PostgreSQL con extensión pgvector.
- Prisma puede requerir SQL adicional para algunas operaciones vectoriales.
- Se debe diseñar adecuadamente índices y política de migraciones.

## Validación

- Docker Compose levanta PostgreSQL con pgvector.
- Prisma aplica migraciones desde cero sin errores.
- Operaciones QR críticas se prueban en transacciones.
- RAG recupera únicamente contenido `Aprobado + Publicado + Vigente`.

---

# ADR-005 — Usar sesiones con cookies HttpOnly y RBAC en backend

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 02-RF-CM, 03-RNF-CM, 06-ARC-CM |

## Contexto

CampusMente maneja información sensible. Existen roles diferenciados: estudiante, psicólogo autorizado, revisor clínico y administrador. El acceso a evaluaciones, fichas y QR debe validarse en el servidor; ocultar una pantalla en frontend no es suficiente.

## Decisión

La autenticación web se implementará mediante sesiones seguras manejadas con cookies `HttpOnly`, `Secure` y `SameSite` según entorno. La autorización se aplicará en NestJS mediante guards y políticas RBAC/ownership.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| JWT en localStorage | Simple en SPA | Mayor exposición ante XSS y gestión delicada de revocación | Rechazada |
| JWT en cookies HttpOnly | Válido | Requiere estrategias adicionales de refresh/revocación | Posible, no elegida inicialmente |
| Sesiones server-side con cookie HttpOnly | Revocación y control más directos; menor exposición en JS | Requiere almacenamiento/gestión de sesiones | **Aceptada** |
| Proveedor externo de auth | Menos código | Dependencia/costo y menor control para curso | Rechazada inicialmente |

## Consecuencias

### Positivas

- El JavaScript del navegador no accede a la cookie de sesión.
- Es posible invalidar sesiones al cambiar rol, suspender cuenta o cerrar sesión.
- RBAC puede centralizarse en guards y políticas backend.

### Negativas

- Se debe proteger contra CSRF según la configuración cross-site.
- Se necesita almacenar o gestionar sesiones de forma segura.
- Requiere configurar correctamente CORS y cookies entre web/API.

## Validación

- Pruebas de rutas protegidas, roles y ownership.
- Verificación de flags de cookie en entorno HTTPS.
- Pruebas de logout e invalidación de sesión.
- Pruebas de IDOR sobre evaluaciones, QR y fichas.

---

# ADR-006 — Procesar PHQ-9, GAD-7 y crisis localmente mediante reglas deterministas

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 02-RF-CM, 03-RNF-CM, 06-ARC-CM |

## Contexto

El propósito principal del sistema es detección temprana orientativa. Los instrumentos estructurados y la identificación de señales críticas requieren comportamiento reproducible, verificable y sin dependencia de disponibilidad o interpretación variable de un LLM.

## Decisión

Los puntajes PHQ-9, GAD-7, clasificación orientativa y reglas de crisis se calcularán dentro del backend de CampusMente con servicios deterministas, configurables, versionados y cubiertos por pruebas.

Gemini no recibirá respuestas reales de cuestionarios, puntajes individuales reales ni decidirá crisis o diagnósticos.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Interpretar todo con Gemini | Conversación flexible | No determinista, difícil de auditar, riesgo clínico y privacidad | Rechazada |
| Calcular en frontend | Respuesta rápida | Lógica manipulable y no confiable como fuente final | Rechazada como fuente de verdad |
| Backend con reglas locales | Reproducible, probado, auditable y privado | Requiere mantener reglas y versiones | **Aceptada** |

## Consecuencias

### Positivas

- Resultados consistentes y verificables.
- Crisis funciona aunque Gemini falle o no exista internet hacia proveedor.
- Pruebas unitarias claras para límites y reglas.
- Menor exposición de datos a terceros.

### Negativas

- Se debe validar clínicamente cada regla antes de uso real.
- Las reglas requieren configuración/versionado al cambiar criterios.
- La clasificación no debe presentarse como diagnóstico.

## Validación

- Tests de puntaje mínimo, máximo e intermedio.
- Tests de prioridad de crisis antes de cualquier adaptador Gemini.
- Logs/auditoría de versión de regla aplicada.
- Revisión de textos visibles para evitar frases diagnósticas.

---

# ADR-007 — Mantener un protocolo de crisis independiente del LLM

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 02-RF-CM, 03-RNF-CM, 06-ARC-CM |

## Contexto

Un sistema de orientación de salud mental no debe depender de la disponibilidad, interpretación o latencia de un LLM ante señales críticas. El proyecto requiere priorizar ayuda humana y rutas institucionales validadas.

## Decisión

CampusMente tendrá un módulo `M04 Crisis` independiente que:

1. Intercepta señales críticas en evaluación y entradas permitidas.
2. Interrumpe los flujos ordinarios.
3. Bloquea llamadas a Gemini para el contexto crítico.
4. Muestra mensajes fijos y contactos/rutas validados.
5. Registra el mínimo evento técnico necesario.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Respuesta libre de LLM ante crisis | Conversación natural | Riesgo alto, no garantiza ayuda adecuada ni disponibilidad | Rechazada |
| Solo recursos estáticos sin detección | Menor complejidad | No prioriza señales críticas estructuradas | Rechazada |
| Motor de reglas + protocolo fijo + ayuda humana | Predecible, auditable, independiente | Requiere validación y actualización institucional | **Aceptada** |

## Consecuencias

### Positivas

- Reduce dependencia de IA para decisiones de alto riesgo.
- Permite pruebas claras de prioridad y latencia.
- Mantiene ayuda crítica disponible si Gemini/RAG falla.

### Negativas

- La cobertura de texto libre mediante reglas es limitada.
- Contactos y mensajes deben mantenerse actualizados.
- No reemplaza servicios profesionales de emergencia.

## Validación

- Prueba que una respuesta crítica produce pantalla de crisis en menos de 1 segundo.
- Prueba que el adaptador Gemini no es llamado.
- Revisar que los contactos publicados tengan fuente, versión y fecha de validación.

---

# ADR-008 — Integrar Gemini mediante adaptador restringido y sin datos sensibles reales en Free Tier

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 03-RNF-CM, 06-ARC-CM, 07-C4-CM |

## Contexto

El docente sugirió integrar un LLM y se desea incorporar Gemini por no contar inicialmente con presupuesto. Sin embargo, CampusMente procesa información relacionada con salud mental y el uso de un servicio gratuito exige límites estrictos de privacidad y seguridad.

## Decisión

Gemini se utilizará solo como copiloto de orientación con tareas guiadas. Se integrará mediante `OrientationAssistantPort` y `GeminiOrientationAdapter`, ejecutados exclusivamente en backend.

Durante Fase 1 y demostración:

- No se enviarán datos personales identificables.
- No se enviarán respuestas o resultados reales individuales de PHQ-9/GAD-7.
- No se enviarán textos libres personales reales ni eventos de crisis.
- Se usarán datos sintéticos o generales no sensibles.
- La respuesta pasará por filtros de entrada y salida.
- El LLM no tendrá acceso a base de datos, QR, archivos, secretos, administración ni herramientas privilegiadas.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| No usar LLM | Menor riesgo y complejidad | Menor innovación y no responde a sugerencia docente | Rechazada |
| LLM con chat terapéutico libre | Experiencia flexible | Riesgo de diagnóstico, dependencia, fuga y alucinación | Rechazada |
| Gemini directo desde frontend | Rápido de implementar | Expone API key y no permite controles robustos | Rechazada |
| Gemini aislado en backend con RAG/filtros | Mantiene innovación con controles y reemplazabilidad | Menor personalización y más desarrollo | **Aceptada** |

## Consecuencias

### Positivas

- Gemini puede sustituirse por otro proveedor futuro sin cambiar reglas del dominio.
- Se reduce exposición de información sensible.
- Se pueden probar filtros y usar mocks para desarrollo.
- El LLM aporta valor en tareas de orientación y preparación, no en decisiones clínicas.

### Negativas

- La experiencia conversacional será intencionalmente limitada.
- El sistema debe desarrollar políticas de entrada/salida y fallback.
- La cuota gratuita puede limitar demostraciones de alto volumen.

## Validación

- Inspeccionar payloads generados por el adaptador en tests.
- Red-team con solicitudes de crisis, diagnóstico, medicación, inyección y fuga.
- Simular errores/cuota agotada y comprobar fallback.
- Confirmar que `GEMINI_API_KEY` existe solo en backend y variables de entorno.

---

# ADR-009 — Implementar RAG solo con contenido aprobado, publicado y vigente

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 02-RF-CM, 03-RNF-CM, 06-ARC-CM |

## Contexto

El copiloto LLM requiere información contextual sobre recursos, procedimiento institucional, preparación de consulta y mensajes aprobados. Permitir que responda desde conocimiento general sin control aumentaría riesgo de información incorrecta, desactualizada o fuera de alcance.

## Decisión

CampusMente implementará RAG mediante PostgreSQL + pgvector. Solo los recursos con estado **Aprobado**, **Publicado** y **Vigente** podrán indexarse o recuperarse para construir el contexto enviado al LLM.

Cada recurso y fragmento recuperado conservará fuente, versión, responsable y fecha de revisión. Los datos de estudiantes no serán indexados para RAG en Fase 1.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Gemini sin RAG | Implementación simple | Mayor alucinación y menor control de fuente | Rechazada |
| Incluir toda la biblioteca en cada prompt | Fácil inicialmente | Costoso, lento y sin recuperación pertinente | Rechazada |
| Base vectorial externa | Herramientas especializadas | Dependencia, costo y complejidad adicional | Rechazada Fase 1 |
| pgvector + contenido aprobado | Integración con DB, trazabilidad y menor infraestructura | Configuración de embeddings y consultas vectoriales | **Aceptada** |

## Consecuencias

### Positivas

- Respuestas más alineadas con contenido validado.
- Trazabilidad de fuente y versión.
- Reutilización de biblioteca de recursos para UI y LLM.
- Menor cantidad de servicios externos.

### Negativas

- Se requiere proceso de indexación/reindexación al publicar/archivar.
- Se debe elegir modelo/proceso de embeddings.
- RAG no garantiza por sí solo que Gemini no alucine; se mantiene filtro de salida.

## Validación

- Pruebas que excluyan recursos borrador, revisión o archivados.
- Pruebas de recuperación de fragmentos relevantes publicados.
- Auditoría que vincule respuestas técnicas con fuente/versiones internas.
- Fallback cuando no existe contenido suficiente.

---

# ADR-010 — Usar QR con token opaco, proyección consentida, expiración y revocación

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 01-VD-CM, 02-RF-CM, 06-ARC-CM, 07-C4-CM |

## Contexto

El QR es un diferenciador clave: permite que el estudiante comparta de forma voluntaria un resumen con el psicólogo después de realizar el registro presencial manual. El QR no puede revelar datos de salud mental si se fotografía, imprime, reenvía o pierde.

## Decisión

El QR contendrá únicamente un **token criptográficamente aleatorio y opaco**. El backend almacenará una proyección exacta de los campos que el estudiante seleccionó y aprobó en una vista previa.

Antes de mostrar el resumen, el sistema validará:

- sesión y rol de psicólogo autorizado;
- existencia del token;
- estado del pase;
- expiración;
- revocación;
- política de uso aplicable.

El estudiante podrá revocar un pase según la política vigente. Toda consulta se auditará.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| QR con JSON/resultados | No necesita backend para leer | Divulga datos sensibles al escanear/copiar | Rechazada |
| QR con URL e ID secuencial | Fácil de construir | Vulnerable a enumeración e identificación | Rechazada |
| QR con token opaco temporal + RBAC | Preserva privacidad, permite revocación/auditoría | Requiere backend y persistencia | **Aceptada** |
| Enviar ficha por correo | Familiar | Exposición en correo y no respeta control granular | Rechazada |

## Consecuencias

### Positivas

- El QR no revela información por sí mismo.
- El estudiante controla qué se comparte.
- Es posible expirar, revocar y auditar acceso.
- Se adapta al flujo manual sin intentar digitalizarlo falsamente.

### Negativas

- Requiere panel de psicólogo autenticado y conectividad.
- La consulta presencial depende de que el estudiante muestre el QR.
- Debe definirse la política de único o múltiple uso.

## Validación

- Inspeccionar contenido QR y comprobar ausencia de datos sensibles.
- Probar tokens inválidos, alterados, expirados y revocados.
- Probar que un estudiante/admin no puede consultar el resumen profesional.
- Confirmar que lo mostrado coincide con la vista previa aprobada.

---

# ADR-011 — Separar la plataforma de CampusMente del flujo presencial manual

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 01-VD-CM, 02-RF-CM, 04-CU-CM |

## Contexto

El proceso actual de la UNSCH exige registro presencial manual con un encargado, derivación a enfermería/triaje y posterior atención en psicología según orden de llegada. No existe agenda digital institucional que CampusMente pueda reemplazar.

## Decisión

CampusMente no implementará agenda de citas, cola, registro de llegada ni triaje clínico. Se integrará de manera ligera mediante:

1. Simulador de primera visita que explica el flujo real.
2. Checklist/ficha de preparación.
3. Pase QR voluntario para el psicólogo, posterior al registro manual.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Crear agenda digital independiente | Llamativo técnicamente | No corresponde al proceso real; podría generar expectativas falsas | Rechazada |
| Reemplazar registro/triaje | Digitalizaría flujo | Fuera de alcance, autoridad y validación institucional | Rechazada |
| Orientar y generar pase QR opcional | Respeta realidad, reduce barreras e integra sin invadir proceso | No elimina trámite presencial | **Aceptada** |

## Consecuencias

### Positivas

- El sistema responde al problema real sin inventar una integración inexistente.
- Reduce incertidumbre y facilita el primer paso.
- Mantiene responsabilidades institucionales claras.

### Negativas

- El impacto depende de que el estudiante decida acudir presencialmente.
- El sistema no puede controlar tiempos de espera ni disponibilidad profesional.

## Validación

- El simulador refleja el flujo validado: encargado → enfermería/triaje → psicología.
- Ninguna pantalla ofrece reservar cita digital.
- El QR se presenta como opcional y no como autorización de atención.

---

# ADR-012 — Implementar desarrollo vertical contract-first, no backend-first absoluto

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 05-HU-CM, 06-ARC-CM |

## Contexto

El proyecto tiene frontend profesional diseñado en Stitch, backend con reglas sensibles y múltiples flujos dependientes. Construir todo el backend antes de verificar UX puede producir endpoints que no responden a las necesidades reales de las pantallas; construir solo frontend puede ignorar seguridad, estados y contratos necesarios.

## Decisión

El desarrollo se realizará por flujos verticales y contratos explícitos:

```text
Prototipo Stitch
        ↓
Contrato API/DTO
        ↓
Backend: dominio + caso de uso + persistencia + endpoint
        ↓
Frontend: pantalla Next.js conectada al contrato/mocks
        ↓
Pruebas unitarias + integración + E2E
```

El orden será: identidad/consentimiento → evaluación → crisis → simulador/contenido → ficha/QR → panel profesional → Gemini/RAG → administración.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Backend completo primero | Dominio listo antes de UI | Riesgo de contratos poco útiles y feedback visual tardío | Rechazada |
| Frontend completo primero | Demo rápida | No valida seguridad, reglas, QR ni persistencia | Rechazada |
| Desarrollo vertical contract-first | Feedback temprano, integración continua y flujos demostrables | Exige planificación y disciplina de contratos | **Aceptada** |

## Consecuencias

### Positivas

- Cada incremento se puede demostrar de extremo a extremo.
- Se detectan temprano problemas de modelo de datos, UX y permisos.
- Facilita ordenar la construcción; todas las funciones de Fase 1 deben entregarse.

### Negativas

- Requiere alternar entre backend, frontend y pruebas.
- Algunos componentes compartidos deben prepararse antes de un flujo completo.

## Validación

- Cada incremento debe contener UI, endpoint, persistencia y pruebas.
- OpenAPI/contratos se actualizan antes o junto con el frontend.
- No se integra Gemini antes de que crisis, contenido, filtros y fallback estén implementados.

---

# ADR-013 — Usar datos sintéticos en desarrollo, pruebas y demostración

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 03-RNF-CM, 05-HU-CM, 06-ARC-CM |

## Contexto

CampusMente trata información potencialmente sensible. Como proyecto académico y prototipo, no se cuenta aún con autorización clínica/institucional para recolectar, transmitir a terceros o demostrar con datos psicológicos reales de estudiantes.

## Decisión

Se utilizarán exclusivamente datos ficticios y claramente marcados como demostración en desarrollo, pruebas, capturas, videos, presentaciones, seeds, QR y flujos Gemini de Fase 1.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Usar datos reales de compañeros | Demo más realista | Riesgo ético, privacidad, falta de consentimiento/validación | Rechazada |
| Datos anonimizados reales | Puede aportar realismo | Reidentificación y complejidad de anonimización | Rechazada en Fase 1 |
| Datos sintéticos | Seguro, reproducible y controlable | Menor realismo | **Aceptada** |

## Consecuencias

### Positivas

- Reduce riesgo de fuga y uso indebido.
- Permite repetir pruebas/demos de manera controlada.
- Facilita publicar repositorio sin datos sensibles.

### Negativas

- No permite concluir eficacia clínica ni comportamiento real de usuarios.
- Requiere diseñar buenos perfiles/escenarios ficticios.

## Validación

- Seed de base de datos con nombres, correos y textos ficticios.
- Revisión de repositorio/capturas para verificar ausencia de datos reales.
- Etiquetas visibles de “Datos de demostración” en entornos demo cuando corresponda.

---

# ADR-014 — Mantener contenido clínico versionado y sujeto a revisión

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 02-RF-CM, 06-ARC-CM |

## Contexto

CampusMente mostrará recursos de bienestar, información sobre primera visita, mensajes de crisis y contexto para RAG. Este contenido debe ser verificable, actualizable y aprobado; no puede depender de texto generado directamente por IA sin supervisión.

## Decisión

Los recursos utilizarán estados:

```text
Borrador → En revisión → Aprobado → Publicado → Archivado
```

Cada versión tendrá fuente, responsable, revisor, fecha de revisión y estado. Solo contenido publicado, con aprobación registrada y vigente será visible al estudiante o recuperable por RAG.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Texto fijo en código | Rápido inicialmente | Difícil de actualizar/auditar; despliegue para cada cambio | Rechazada |
| Publicación directa por administrador | Ágil | Riesgo de contenido no revisado | Rechazada |
| Flujo de revisión y versionado | Trazable, seguro, compatible con RAG | Mayor diseño de estados/permisos | **Aceptada** |

## Consecuencias

### Positivas

- Trazabilidad de fuente y vigencia.
- Menor riesgo de contenido desactualizado.
- Mismo repositorio de contenido alimenta UI y RAG.

### Negativas

- Requiere roles de edición/revisión y estado de aprobación.
- El contenido de demostración debe marcarse como pendiente o sintético si no fue revisado clínicamente.

## Validación

- Probar que un borrador no aparece en biblioteca/RAG.
- Registrar aprobador y versión al publicar.
- Probar que un recurso archivado deja de estar disponible para estudiantes y LLM.

---

# ADR-015 — Separar datos de identidad, evaluación, ficha y auditoría por dominios lógicos

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Decisores** | Jose Yaranga |
| **Relacionado con** | 03-RNF-CM, 06-ARC-CM |

## Contexto

El sistema requiere cuentas registradas, pero debe minimizar exposición de información sensible. La identidad, respuestas de evaluación, fichas privadas, proyecciones QR y auditoría tienen diferentes finalidades y permisos.

## Decisión

La base PostgreSQL se organizará por dominios lógicos y relaciones internas mediante identificadores. Se evitará duplicar nombre/correo dentro de respuestas de evaluación. Los accesos se aplicarán mediante ownership y RBAC.

```text
identity       usuarios, roles, sesiones, consentimientos
assessment     evaluaciones, respuestas, resultados, reglas
qr             fichas, pases, proyecciones y accesos
content        recursos, revisiones y vectores
administration auditoría, incidentes y métricas
```

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas | Resultado |
|---|---|---|---|
| Una tabla grande de usuario con todo | Implementación rápida | Alta exposición, baja mantenibilidad y permisos difíciles | Rechazada |
| Bases de datos separadas por microservicio | Aislamiento fuerte | Complejidad excesiva para Fase 1 | Rechazada |
| Dominios lógicos en PostgreSQL compartido | Equilibrio entre privacidad, consistencia y simplicidad | Requiere disciplina de acceso y modelo de datos | **Aceptada** |

## Consecuencias

### Positivas

- Permite políticas de acceso distintas por tipo de dato.
- Facilita evolución a separación física futura si fuera necesaria.
- Reduce duplicación de identificadores personales.

### Negativas

- No sustituye cifrado, RBAC ni controles de aplicación.
- Requiere diseño cuidadoso de claves foráneas y consultas.

## Validación

- Modelo de datos documenta propietario, finalidad y permisos de cada entidad.
- Pruebas de ownership impiden acceso cruzado entre estudiantes.
- Administración no clínica consulta solo datos agregados/administrativos.

---

# 2. Índice resumido de decisiones

| ADR | Decisión | Estado |
|---|---|---|
| ADR-001 | Monolito modular con arquitectura hexagonal | Aceptado |
| ADR-002 | TypeScript full-stack con Next.js y NestJS | Aceptado |
| ADR-003 | Stitch para prototipo visual + Next.js/Tailwind para implementación | Reemplazado por ADR-024 |
| ADR-004 | PostgreSQL + Prisma + pgvector | Aceptado |
| ADR-005 | Sesiones HttpOnly y RBAC backend | Aceptado |
| ADR-006 | PHQ-9/GAD-7/crisis locales y deterministas | Aceptado |
| ADR-007 | Crisis independiente de LLM | Aceptado |
| ADR-008 | Gemini aislado y sin datos sensibles reales en Free Tier | Aceptado |
| ADR-009 | RAG solo con contenido publicado, con aprobación registrada y vigente | Aceptado |
| ADR-010 | QR opaco temporal, consentido, revocable y auditado | Aceptado |
| ADR-011 | No digitalizar el flujo presencial manual | Aceptado |
| ADR-012 | Desarrollo vertical contract-first | Aceptado |
| ADR-013 | Datos sintéticos para desarrollo/demostración | Aceptado |
| ADR-014 | Contenido versionado y revisado | Aceptado |
| ADR-015 | Separación lógica de dominios de datos | Aceptado |

---

# 3. Decisiones pendientes

| ID propuesto | Decisión pendiente | Estado | Criterio para cerrarla |
|---|---|---|---|
| ADR-016 | QR vinculado al primer psicólogo, revocable y reexhibible | Aceptado por decisión del usuario | Implementar y probar vinculación transaccional y autorización en cada consulta. |
| ADR-017 | Vigencia QR de siete días desde creación | Aceptado por decisión del usuario | `10080` minutos; no reiniciar al consultar o descargar. |
| ADR-018 | Proveedor de correo para demo | Aceptado | Adaptador capturado en memoria/local ($0) y Resend/Brevo para demo externa autorizada (ADR-018). |
| ADR-019 | Plataforma de despliegue demo | Aceptado | Docker Compose / VPS UNSCH ($0) y Railway como candidato PaaS nube (ADR-019). |
| ADR-020 | Modelo/proveedor de embeddings | Aceptado | text-embedding-004 (768 dim) y synthetic-hash-768 determinista en CI (ADR-020). |
| ADR-021 | Política de retención/eliminación de datos | Propuesto | Validar con contexto institucional/ético. |
| ADR-022 | Reglas y contactos de crisis | Propuesto | Revisión profesional e institucional obligatoria. |
| ADR-023 | Tokens visuales CampusMente | Propuesto | Completar iteraciones en Figma y pruebas de accesibilidad. |
| ADR-024 | Diseño frontend en Figma vía MCP + 21st (reemplaza ADR-003 / Google Stitch) | Aceptado | Aplicar flujo Figma MCP + 21st + Next.js/Tailwind en la reconstrucción de `apps/web`. |

---

# 4. Criterios de aceptación del documento

Este registro ADR se considera aprobado si:

- [ ] Documenta las decisiones que condicionan la estructura del sistema.
- [ ] Cada decisión incluye contexto, alternativas, consecuencias y validación.
- [ ] Las decisiones concuerdan con requisitos funcionales/no funcionales y diagramas C4.
- [ ] Se distinguen decisiones aceptadas de decisiones pendientes.
- [ ] Puede utilizarse para justificar trade-offs durante la exposición del curso.

---

# 5. Siguiente documento

El siguiente entregable será:

> **09-modelo-datos-campusmente.md**

Definirá entidades, relaciones, campos sensibles, reglas de integridad, estados, índices, separación lógica de dominios y un modelo ER en Mermaid para PostgreSQL + Prisma.


---

# ADR-016/017 — políticas de QR consolidadas

**Estado:** aceptadas para la construcción, por decisiones expresas del usuario.

**Contexto:** el estudiante necesita volver a mostrar su pase después de salir de la aplicación; el profesional puede requerir consultar nuevamente el mismo resumen.

**Decisión:** vigencia exacta de siete días desde creación; primera consulta exitosa vincula atómicamente al psicólogo. Solo el mismo profesional puede reabrirlo mientras conserva autorización. El propietario puede revocar en cualquier momento y recuperar/descargar la imagen desde una sesión posterior. El token tiene hash de búsqueda y una copia cifrada autenticada bajo clave del backend. Marcar atención no cancela el pase.

**Alternativas:** un solo uso impediría la reapertura aceptada; almacenar únicamente hash impediría recuperar la imagen; almacenar token plano expone una credencial. Se rechazan esas alternativas.

**Consecuencias:** se añade gestión de claves, concurrencia y autorización de la imagen. La revocación impide accesos futuros, sin retractar información ya vista.

**Validación:** reapertura por el mismo profesional, denegación al segundo, consulta simultánea, revocación después de consulta, expiración exacta y descarga del propietario sin renovar TTL.

ADR-018..023 continúan diferenciando decisiones técnicas por cerrar de validaciones institucionales. Correo local capturado y despliegue Docker permiten empezar sin elegir proveedor público. Modelo de embeddings, hosting externo y diseño visual se deciden con evidencia durante los incrementos correspondientes. Reglas, contactos y retención para datos reales requieren validación externa; no se consideran aprobados porque una demo funcione.

# ADR-018/019 — Hosting y Correo para Despliegue y Demostración

**Estado:** aceptadas para la construcción (CM-OPS-001).

**Contexto:** El sistema requiere un proveedor de mensajería para recuperación de contraseñas sin filtrar datos clínicos ni requerir compras forzadas, y una plataforma de despliegue que soporte Next.js SSR, NestJS API y PostgreSQL con extensión `pgvector` con costo cero obligatorio en Fase 1.

**Decisión:** 
- **ADR-018 (Correo):** Adopción de estrategia de dos niveles: nivel base local/CI con `CapturedEmailAdapter` en memoria ($0 y cero fugas a internet), y selección de **Resend / Brevo** como candidatos para demostración remota externa cuando se autorice institucionalmente. Prohibición estricta de incluir datos clínicos o de salud en correos electrónicos.
- **ADR-019 (Hosting y Despliegue):** Adopción de **Docker Compose multi-stage** (ejecutable en máquina local o en servidor Ubuntu On-Premise de la UNSCH) como topología base de Fase 1 ($0 de costo y máxima soberanía de datos conforme a la Ley N° 29733). Selección de **Railway** (o Render) como candidato PaaS para demo externa en la nube bajo subdominios institucionales unificados (SameSite=Strict/Lax y HTTPS).
- **Límite Operacional:** La ausencia de cuentas o tarjetas de crédito para despliegues en la nube queda documentada como bloqueo del despliegue externo (`DESTINO-AUTORIZADO`), sin bloquear en ningún momento el desarrollo, pruebas ni certificación del software.

---

## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-33 | PENDIENTE_DECISION | ADR020 y calibración con corpus; mock no equivale a RAG real; credenciales faltantes bloquean smoke real. |
| AUD-36 | PENDIENTE_VALIDACION | Tareas VAL reales separadas; no inventar firma/revisor/licencia ni publicar para piloto con sintéticos. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
