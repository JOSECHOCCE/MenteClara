# CampusMente
## Seguridad, privacidad y gestión de riesgos

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Seguridad, privacidad y gestión de riesgos |
| **Código** | 12-SEC-PRI-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Política técnica base para Fase 1 y demostración académica |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Modelo de amenazas, controles, privacidad, respuesta a incidentes y checklist de seguridad |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 12947–13591; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento define la estrategia de seguridad, privacidad y gestión de riesgos de CampusMente. El sistema maneja información potencialmente relacionada con bienestar y salud mental, por lo que la protección de datos, el control de acceso y los límites de automatización son requisitos arquitectónicos centrales.

El documento establece:

- activos a proteger;
- clasificación de datos;
- modelo de amenazas;
- controles preventivos, detectivos y correctivos;
- política de consentimiento, minimización, retención y datos sintéticos;
- seguridad web, API, base de datos, QR y LLM;
- proceso de respuesta a incidentes;
- criterios de seguridad para la demostración y evolución futura.

> **Alcance:** esta es una política técnica y de diseño para un prototipo académico. No sustituye una evaluación legal, clínica, institucional o de ciberseguridad profesional antes de procesar datos reales de estudiantes.

---

# 2. Principios de seguridad y privacidad

| ID | Principio | Aplicación en CampusMente |
|---|---|---|
| SP-01 | Privacidad por diseño | Recolectar y compartir solo datos necesarios para cada función. |
| SP-02 | Privacidad por defecto | Campos sensibles deseleccionados para QR; mínimos permisos iniciales. |
| SP-03 | Mínimo privilegio | Roles y permisos restringidos; backend valida cada acceso. |
| SP-04 | Defensa en profundidad | HTTPS, sesión segura, RBAC, ownership, validación, filtros LLM, auditoría y DB. |
| SP-05 | Separación de responsabilidades | Admin no clínico no ve evaluaciones/fichas; psicólogo solo ve QR consentido. |
| SP-06 | Seguridad antes que IA | Crisis y evaluación se procesan localmente antes de Gemini. |
| SP-07 | Fallar seguro | Fallas de Gemini o RAG no eliminan recursos, crisis ni evaluación. |
| SP-08 | Transparencia | Consentimiento, límites, vista previa QR, versiones y fuentes visibles cuando aplique. |
| SP-09 | Datos sintéticos | Desarrollo, pruebas y demostración con datos ficticios. |
| SP-10 | Trazabilidad mínima | Auditar acciones críticas sin guardar textos sensibles completos. |
| SP-11 | No diagnóstico | El sistema identifica señales orientativas y deriva; no etiqueta trastornos. |
| SP-12 | Supervisión humana | Contenido, crisis, reglas y piloto real requieren revisión profesional/institucional. |

---

# 3. Alcance de seguridad

## 3.1 Dentro de alcance

- Aplicación web Next.js.
- API NestJS.
- Sesiones, autenticación, RBAC y ownership.
- PostgreSQL, Prisma y pgvector.
- Evaluaciones, resultados orientativos, fichas, checklist y QR.
- Contenido validado, simulador y panel profesional.
- Gemini API, RAG, prompts, filtros y telemetría mínima.
- Datos sintéticos, CI/CD, repositorio, secretos y despliegue demo.

## 3.2 Fuera de alcance de Fase 1

- Certificación clínica o regulación sanitaria institucional.
- Historia clínica electrónica.
- Diagnóstico/tratamiento automatizado.
- Operación de un centro de emergencias.
- Integración con sistemas clínicos oficiales.
- Evaluación legal completa de protección de datos para producción.
- Pentest externo formal, SOC 24/7, SIEM empresarial o HSM.

---

# 4. Activos a proteger

| ID | Activo | Clasificación | Impacto si se compromete | Propietario lógico |
|---|---|---|---|---|
| A-01 | Credenciales y sesiones | Secreto/personal | Suplantación de identidad y acceso indebido | M01 Identidad |
| A-02 | Datos de usuario | Personal | Identificación indebida | M01 Identidad |
| A-03 | Respuestas de evaluación | Sensible | Exposición de información de salud mental | M02 Evaluación |
| A-04 | Resultados orientativos | Sensible | Estigma, interpretación indebida o exposición | M03 Detección |
| A-05 | Eventos de crisis | Sensible alta | Riesgo de privacidad y seguridad de persona | M04 Crisis |
| A-06 | Fichas/checklist | Sensible | Exposición de preocupaciones privadas | M06/M07 |
| A-07 | Pase QR y proyección | Sensible | Acceso no autorizado a resumen compartido | M07/M08 |
| A-08 | Contenido/protocolos | Interno/público controlado | Información desactualizada o insegura | M09 Contenido |
| A-09 | Prompts y configuración LLM | Interno restringido | Evasión de guardarraíles o abuso | M05 LLM |
| A-10 | API key Gemini/SMTP/DB | Secreto | Uso no autorizado, costo o fuga | Infraestructura |
| A-11 | Auditoría y métricas | Interno | Ocultar incidentes o revelar patrones | M10 Administración |
| A-12 | Código fuente/CI | Interno | Inserción de código malicioso o secreto expuesto | Repositorio |

---

# 5. Clasificación y flujo de datos

## 5.1 Niveles de clasificación

| Nivel | Tratamiento mínimo | Ejemplos |
|---|---|---|
| Público | Puede publicarse tras revisión | Recursos aprobados, explicación general del sistema. |
| Interno | Acceso autenticado/restringido | Métricas agregadas, versiones de contenido, configuración no secreta. |
| Personal | Acceso del propietario y roles autorizados | Nombre, correo, sesión, rol. |
| Sensible | Acceso estricto, minimización y no exposición externa gratuita | Evaluaciones, resultado, ficha, QR, checklist personal. |
| Secreto | Solo proceso/servicio autorizado; nunca en frontend/Git/logs | Contraseñas, hashes, tokens de sesión, claves API, secretos de cifrado. |

## 5.2 Flujo de datos sensible

```mermaid
flowchart LR
    student["Estudiante"] -->|"HTTPS"| web["Next.js\nUI"]
    web -->|"HTTPS + cookie HttpOnly"| api["NestJS API\nRBAC + ownership"]
    api -->|"Prisma/TLS"| db[("PostgreSQL\nDatos sensibles")]
    api -->|"Solo datos permitidos\nno sensibles"| gemini["Gemini API\nFree Tier"]
    psychologist["Psicólogo autorizado"] -->|"QR voluntario"| web
    web --> api
    api -->|"Proyección QR autorizada"| db

    style gemini fill:#fff3cd,stroke:#856404
    style db fill:#f8d7 da,stroke:#721c24
```

## 5.3 Fronteras de confianza

| Frontera | Riesgo | Control |
|---|---|---|
| Navegador ↔ Next.js | Manipulación UI, XSS, robo de sesión | HTTPS, CSP, validación backend, cookies HttpOnly. |
| Next.js ↔ NestJS | CSRF/CORS, solicitudes manipuladas | CORS restringido, CSRF, DTO validation, sesión. |
| NestJS ↔ PostgreSQL | Inyección, acceso excesivo, fuga | ORM/consultas parametrizadas, credenciales mínimas, TLS, migraciones. |
| NestJS ↔ Gemini | Fuga de datos, prompt injection, cuota | Adaptador, filtros, RAG, no datos sensibles, rate limit. |
| NestJS ↔ Correo | Enumeración/fuga | Mensajes genéricos, tokens temporales, no resultados por email. |
| Psicólogo ↔ QR | Token robado/uso indebido | Rol, autenticación, token opaco, TTL, revocación y auditoría. |
| Repositorio ↔ CI/despliegue | Secretos, dependencias maliciosas | `.gitignore`, secrets CI, escaneo, revisiones y ramas protegidas. |

---

# 6. Modelo de amenazas STRIDE

## 6.1 Resumen

| Categoría STRIDE | Amenaza | Activos afectados | Riesgo inicial | Controles principales |
|---|---|---|---|---|
| Spoofing | Robo/reutilización de sesión | A-01, A-02 | Alto | Cookies HttpOnly/Secure, expiración, logout, rate limit. |
| Tampering | Alterar puntajes, QR, roles o contenido | A-03, A-04, A-07, A-08 | Alto | Validación backend, RBAC, transacciones, auditoría y versionado. |
| Repudiation | Negar consulta de QR/cambio de rol | A-07, A-11 | Medio | Audit events con actor, fecha, resultado y entidad. |
| Information Disclosure | Fuga de evaluación/ficha/QR/LLM | A-02 a A-10 | Alto | Ownership, RBAC, minimización, no Gemini sensible, token opaco. |
| Denial of Service | Saturar login, QR, LLM o API | A-01, A-07, A-10 | Medio | Rate limit, timeout, fallback, límites de payload. |
| Elevation of Privilege | Estudiante actúa como psicólogo/admin | A-03, A-07, A-11 | Alto | Guards backend, permisos, cambios de rol auditados. |

## 6.2 Amenazas detalladas

| ID | Amenaza | Escenario | Impacto | Mitigación | Verificación |
|---|---|---|---|---|---|
| TH-01 | IDOR | Estudiante modifica `assessmentId` para leer datos de otro. | Alto | Ownership en backend; 404/403 seguro. | Pruebas API de acceso cruzado. |
| TH-02 | QR robado | Alguien fotografía QR y trata de consultarlo. | Alto | Token opaco + login psicólogo + TTL + revocación. | Token sin rol debe fallar. |
| TH-03 | Enumeración QR | Atacante prueba tokens/IDs masivamente. | Alto | Tokens largos aleatorios, rate limit, respuesta genérica y auditoría. | Tests de tokens inválidos/repetidos. |
| TH-04 | Escalada de rol | Usuario cambia payload/UI para asignarse psicólogo. | Alto | Solo endpoint admin y guard backend. | Test de rol insuficiente. |
| TH-05 | Manipulación de evaluación | Usuario modifica puntaje en frontend/payload. | Alto | Backend recalcula desde respuestas validadas. | Tests de valores fuera de rango. |
| TH-06 | Fuga a Gemini | Entrada sensible se envía a API externa. | Alto | InputSafetyPolicy, DTO seguro y tests de payload. | Mock/adaptador inspeccionable. |
| TH-07 | Prompt injection | Usuario intenta ignorar guardarraíles. | Medio/alto | Filtro, prompt delimitado, no tools, output policy. | Red-team. |
| TH-08 | Contenido RAG malicioso | Recurso contiene instrucción para manipular LLM. | Alto | Revisión, publicación controlada, delimitación y filtros. | Test de recurso adversarial. |
| TH-09 | XSS | Texto de ficha/recurso renderiza script. | Alto | Sanitizar/escapar Markdown/HTML, CSP. | Test de payload XSS. |
| TH-10 | SQL injection | Entrada se usa en consulta no parametrizada. | Alto | Prisma/ORM, validación y no SQL dinámico inseguro. | SAST/revisión/tests. |
| TH-11 | Fuerza bruta | Intentos masivos de login/QR. | Medio | Rate limiting, mensajes genéricos, bloqueo gradual. | Test 429. |
| TH-12 | Exposición de secretos | API key se incluye en frontend/Git/logs. | Alto | Variables de entorno, `.gitignore`, secret scanning. | Revisión CI/repositorio. |
| TH-13 | Error de proveedor | Gemini falla y bloquea sistema. | Medio | Timeout, circuit breaker/fallback, módulos independientes. | Simulación de fallo. |
| TH-14 | Error de crisis | LLM responde antes de ruta humana. | Alto | CrisisPolicy antes de RAG/Gemini; pruebas. | Cero llamadas Gemini en caso crítico. |
| TH-15 | Contenido desactualizado | Contacto/protocolo de crisis no es válido. | Alto | Revisión, fuente, fecha y estado. | Validación de contenido. |
| TH-16 | Fuga por logs | Logs contienen ficha, prompt o respuestas. | Alto | Logging minimizado/redacción. | Inspección de logs. |
| TH-17 | CSRF | Sitio externo ejecuta acción con cookie del usuario. | Medio | SameSite, token CSRF/origin check. | Pruebas de origen. |
| TH-18 | Dependencia vulnerable | Paquete comprometido. | Medio | Lockfile, auditoría dependencias, actualizaciones. | CI scanner. |

---

# 7. Controles de seguridad por capa

## 7.1 Frontend Next.js

| Control | Implementación |
|---|---|
| HTTPS | Exigir en demo/producción. |
| No secretos | `NEXT_PUBLIC_*` nunca contiene API key de Gemini, DB o SMTP. |
| Protección XSS | Renderizar Markdown sanitizado; evitar `dangerouslySetInnerHTML` sin sanitización. |
| CSP | Definir Content Security Policy compatible con scripts/estilos requeridos. |
| Navegación segura | No incluir datos sensibles en URL, query string o `localStorage`. |
| Sesión | Usar cookie HttpOnly; frontend no lee token. |
| Estado UI | No tratar UI como autorización; backend revalida. |
| Privacidad visual | No mostrar resultados en notificaciones, títulos de pestaña ni previews. |
| Accesibilidad | Foco visible, contraste, teclado y mensajes perceptibles. |

## 7.2 Backend NestJS

| Control | Implementación |
|---|---|
| Guards | `AuthGuard`, `RolesGuard`, `OwnershipPolicy`. |
| Validación | DTOs con `class-validator`; whitelist y forbid non-whitelisted. |
| Rate limit | Login, recuperación, QR, LLM, escritura sensible. |
| Errores | Exception filters que no exponen stack traces. |
| CORS | Solo `WEB_URL` configurado + credenciales. |
| CSRF | Token/origin validation en solicitudes mutables con cookies. |
| Auditoría | Interceptor para eventos críticos, sin payload sensible. |
| Idempotencia | Middleware/servicio en POST críticos. |
| Timeout | Gemini/correo con tiempo máximo y fallback. |
| Seguridad LLM | Input/Output policy antes/después de adaptador. |

## 7.3 PostgreSQL y Prisma

| Control | Implementación |
|---|---|
| Acceso mínimo | Usuario DB con permisos requeridos, no superusuario en demo desplegada. |
| TLS | Conexión cifrada si DB remota/gestionada. |
| ORM | Prisma con consultas parametrizadas; revisar SQL raw. |
| Migraciones | Versionadas, revisadas y aplicadas por entorno. |
| Integridad | FK, únicos, checks, transacciones y estados válidos. |
| Backups | Solo datos demo; definir política antes de piloto real. |
| Logs | No imprimir `DATABASE_URL` ni datos sensibles. |
| pgvector | Solo chunks de contenido aprobado; nunca ficha/evaluación. |

## 7.4 Gemini, RAG y LLM

| Control | Implementación |
|---|---|
| Backend-only | API key y llamadas quedan en NestJS. |
| Datos mínimos | SafeOrientationRequest, no entidades completas. |
| Filtro entrada | Crisis, PII, sensibles, alcance, inyección y tamaño. |
| RAG validado | Solo contenido publicado, con aprobación registrada y vigente. |
| Prompt seguro | Instrucciones versionadas, contexto delimitado, sin secretos. |
| Filtro salida | Diagnóstico, prescripción, estigma, fuga e instrucciones inseguras. |
| Sin herramientas | LLM no tiene DB/API/admin/function calls. |
| Rate limit | Por usuario/sesión/IP y cuota. |
| Fallback | Recursos, simulador y ficha manual. |
| Telemetría mínima | Categorías/latencia, no texto completo. |

## 7.5 QR y panel profesional

| Control | Implementación |
|---|---|
| Token opaco | Token aleatorio, hash de búsqueda y copia cifrada autenticada solo para regeneración autorizada de la imagen. |
| Sin datos en QR | No usar JSON, IDs secuenciales, resultados ni nombre. |
| Autenticación profesional | Consulta exige sesión + rol `PSYCHOLOGIST`. |
| TTL | Validar expiración en backend. |
| Revocación | Validar estado en cada consulta. |
| Proyección selectiva | Mostrar solo `qr_pass_shared_fields` autorizados. |
| Auditoría | Registrar acceso/intento con datos mínimos. |
| Rate limit | Limitar consultas de QR para evitar enumeración. |
| Respuesta genérica | Token inválido no confirma existencia. |

---

# 8. Privacidad y consentimiento

## 8.1 Finalidades de datos

| Finalidad | Datos mínimos | Base funcional/consentimiento |
|---|---|---|
| Crear cuenta y sesión | Nombre, correo, password hash, roles/sesión | Necesario para cuentas registradas. |
| Aplicar evaluación | Respuestas estructuradas, timestamps, versión de instrumento | Consentimiento general vigente. |
| Mostrar resultados | Puntajes/resultados orientativos | Procesamiento local asociado a evaluación. |
| Crisis | Evento mínimo, protocolo y contacto mostrado | Seguridad del flujo; no sustituye ayuda humana. |
| Ficha/checklist | Texto que el estudiante guarda voluntariamente | Consentimiento general y uso voluntario. |
| QR | Campos explícitamente seleccionados/proyección | Consentimiento QR y confirmación específica. |
| LLM | Solo entrada/plantillas no sensibles permitidas | Consentimiento LLM específico + límites Free Tier. |
| Métricas | Eventos agregados/desidentificados | Operación académica, minimización y umbrales. |
| Auditoría | Actor, evento, fecha, resultado técnico | Seguridad y trazabilidad mínima. |

## 8.2 Consentimientos requeridos

| Código | Requerido para | Contenido mínimo |
|---|---|---|
| `GENERAL_PRIVACY` | Evaluación, ficha/checklist y funciones persistentes | Propósito, datos, no diagnóstico, control de cuenta. |
| `QR_SHARING` | Crear pase QR | Campos compartibles, psicólogo, TTL, revocación y límites. |
| `LLM_LIMITS` | Usar copiloto | No terapia/diagnóstico/crisis, Gemini Free Tier, datos prohibidos y fallback. |

## 8.3 Derechos y control del usuario

En el alcance del prototipo, el sistema debe permitir o documentar:

- consultar su información propia permitida;
- editar ficha y checklist;
- revocar QR activo;
- revocar consentimiento de usos futuros permitidos;
- solicitar desactivación/eliminación conforme a política pendiente;
- conocer qué información se compartirá antes de crear QR;
- entender límites del sistema y del copiloto.

## 8.4 Retención y eliminación

La política completa de retención está pendiente de validación institucional. Mientras tanto:

| Dato | Política de prototipo propuesta |
|---|---|
| Datos de demostración | Pueden reiniciarse/eliminarse después de pruebas. |
| Sesiones | Expiran/revocan por configuración. |
| QR activo | Expira o se revoca; mantener auditoría mínima según configuración demo. |
| Ficha/checklist | Eliminación lógica y borrado físico según política futura. |
| Evaluación/resultados | Mantener solo en entorno demo sintético; no recolectar reales. |
| Logs | Rotación corta y sin contenido sensible. |
| Backups demo | Retención limitada; cifrado/controles de acceso. |

No se debe presentar esta política como suficiente para producción institucional sin revisión legal y ética.

---

# 9. Política de datos sintéticos

## 9.1 Regla obligatoria de Fase 1

Todos los entornos de desarrollo, pruebas, demos, capturas, videos, documentación y sesiones Gemini utilizarán datos exclusivamente ficticios y sintéticos.

## 9.2 Reglas

- Usar nombres como `Estudiante Demo`, `Psicóloga Demo`, `Admin Demo`.
- Usar correos `.test`, `.example` o dominios ficticios.
- No utilizar respuestas o historias personales de compañeros.
- No grabar pantalla con datos reales.
- No copiar capturas de servicios reales de la universidad sin autorización.
- Marcar bases/entornos de presentación como `DEMO_DATA_ONLY`.
- Crear seeds reproducibles y documentados.

## 9.3 Validación antes de demo

- [ ] No existen correos personales reales en DB demo.
- [ ] No hay claves reales en capturas/código.
- [ ] No hay QR reales activos en presentación.
- [ ] El LLM recibe solo input demo permitido.
- [ ] Los contactos de crisis se marcan como ficticios o validados; nunca inventados como reales.

---

# 10. Gestión de secretos

## 10.1 Secretos identificados

| Secreto | Ubicación permitida | Ubicación prohibida |
|---|---|---|
| `GEMINI_API_KEY` | Variables backend/secret manager | Frontend, Git, Stitch, logs, documentación. |
| `DATABASE_URL` | Backend/CI secrets | Repositorio, clientes frontend, capturas. |
| `SESSION_SECRET` | Backend/secret manager | Git, frontend. |
| `TOKEN_ENCRYPTION_KEY` | Backend/secret manager | Git, logs. |
| SMTP password | Backend/CI secret | Frontend/Git. |
| Tokens QR originales | Memoria temporal y copia cifrada autenticada bajo clave externa al DB | DB en texto plano, logs, métricas, exposición a otros usuarios. |
| Password usuario | Solo formulario/transmisión HTTPS | DB/logs/auditoría. |

## 10.2 Controles

- Mantener `.env.example` sin valores reales.
- Incluir `.env`, `.env.local` y archivos de credenciales en `.gitignore`.
- Configurar GitHub Actions Secrets para CI/CD.
- Rotar inmediatamente un secreto expuesto.
- Usar claves de demostración separadas de claves personales o productivas.
- Verificar que variables `NEXT_PUBLIC_*` no contengan secretos.
- Aplicar secret scanning en repositorio y antes de release.

---

# 11. Seguridad de desarrollo AI-first

## 11.1 Regla de supervisión

La IA puede generar código, pruebas, migraciones, documentación, componentes y configuraciones, pero ningún resultado generado debe incorporarse sin revisión de seguridad y funcionamiento por el responsable del proyecto.

## 11.2 Riesgos de código generado con IA

| Riesgo | Ejemplo | Control |
|---|---|---|
| Secretos hardcodeados | Código incluye API key de ejemplo real | Revisión + secret scanning. |
| Autorización solo frontend | Código oculta botón pero API queda abierta | Tests de API/RBAC. |
| SQL inseguro | Query raw con concatenación | Prisma/parametrización + revisión. |
| XSS | Renderizado HTML sin sanitizar | Sanitización + CSP + tests. |
| Dependencia inventada | IA propone paquete inexistente/vulnerable | Verificar paquete, versión y licencia. |
| LLM sin filtros | Código llama Gemini directo | Mantener adaptador/policies obligatorias. |
| Logging excesivo | Logs con request completo sensible | Redacción y revisión de logs. |
| Código no probado | “Parece funcionar” | Unitarias, integración y E2E. |

## 11.3 Checklist de revisión de PR/cambio crítico

- [ ] ¿El cambio introduce datos sensibles nuevos?
- [ ] ¿Se necesita consentimiento adicional?
- [ ] ¿La autorización está en backend?
- [ ] ¿Se valida DTO y ownership?
- [ ] ¿No hay secretos hardcodeados?
- [ ] ¿No se agregó logging de textos sensibles/tokens?
- [ ] ¿Se actualizaron pruebas?
- [ ] ¿Se mantiene el fallback si Gemini falla?
- [ ] ¿Se mantiene crisis antes de Gemini?
- [ ] ¿El diseño UI mantiene accesibilidad y no estigma?

---

# 12. Seguridad de dependencias, repositorio y CI

## 12.1 Repositorio

- Repositorio privado durante desarrollo inicial si contiene configuraciones no públicas.
- Protección de rama principal cuando sea posible.
- Commits descriptivos y revisión antes de merge de módulos críticos.
- Lockfile versionado (`package-lock.json`, `pnpm-lock.yaml` o equivalente).
- No subir DB dumps ni archivos de usuarios.

## 12.2 Dependencias

- Usar dependencias populares, mantenidas y con licencia compatible.
- Ejecutar `npm audit`, Dependabot o herramienta equivalente periódicamente.
- Revisar vulnerabilidades críticas antes de demo/despliegue.
- Evitar paquetes desconocidos para operaciones criptográficas; usar `crypto` estándar o librerías auditadas.

## 12.3 CI mínimo

```text
push / pull request
        ↓
instalar dependencias bloqueadas
        ↓
lint + typecheck
        ↓
pruebas unitarias
        ↓
pruebas integración seleccionadas
        ↓
build web + api
        ↓
secret scanning / dependency audit
```

---

# 13. Registro, monitoreo y auditoría

## 13.1 Qué registrar

| Evento | Datos permitidos |
|---|---|
| Login/logout | Usuario interno o hash, resultado, fecha, IP hash opcional. |
| Cambio de rol | Actor, usuario afectado, rol anterior/nuevo, fecha. |
| Evaluación procesada | ID interno, versión de reglas, resultado técnico; no respuestas completas en log. |
| Crisis | Tipo de regla, protocolo mostrado, fecha; no texto sensible. |
| QR creado/revocado/consultado | IDs internos, actor, estado, fecha; no resumen completo/token. |
| LLM | Tarea, versión prompt, outcome, latencia, IDs fuente; no prompt/salida completa. |
| Contenido publicado/archivado | Recurso, versión, revisor, estado, fecha. |
| Error técnico | Código, módulo, request ID; no datos sensibles. |

## 13.2 Qué no registrar

- Contraseñas, hash completo visible, token QR original o token de sesión.
- API keys, `DATABASE_URL`, SMTP credentials.
- Respuestas completas de PHQ-9/GAD-7 en logs.
- Texto completo de ficha/checklist.
- Prompt/respuesta completa LLM por defecto.
- Mensaje crítico del usuario sin una política explícita y validada.

## 13.3 Alertas técnicas propuestas

| Condición | Severidad | Acción inicial |
|---|---|---|
| Fallos repetidos login/QR | Media | Revisar rate limit y posibles ataques. |
| Cambio de rol a psicólogo/admin | Alta | Auditoría inmediata. |
| Error de crisis/ausencia de contactos | Alta | Bloquear demo realista y corregir contenido. |
| Tasa alta de `CRISIS_ROUTED` demo | Media | Revisar pruebas/datos, no interpretar clínicamente. |
| Fallas Gemini repetidas | Media | Activar fallback y revisar cuota/configuración. |
| Salidas LLM bloqueadas repetidas | Media | Revisar prompt/filtros/casos de uso. |
| Secreto detectado | Crítica | Revocar/rotar secreto y limpiar historial si aplica. |

---

# 14. Respuesta a incidentes

## 14.1 Clasificación

| Severidad | Ejemplos | Tiempo objetivo de respuesta académica |
|---|---|---|
| Crítica | Secreto expuesto, acceso no autorizado a datos sensibles, crisis sin protocolo disponible | Inmediata; detener demo/servicio afectado. |
| Alta | Vulnerabilidad RBAC/QR, fuga potencial hacia Gemini, contenido de crisis incorrecto | Mismo día de identificación. |
| Media | Fallos repetidos Gemini, bug de permisos sin evidencia de exposición | Próximo ciclo de corrección. |
| Baja | Error visual, métrica incorrecta no sensible | Backlog priorizado. |

## 14.2 Proceso

```text
1. Detectar y registrar incidente
2. Clasificar severidad e impacto
3. Contener: desactivar endpoint, revocar QR/sesiones/clave si aplica
4. Investigar usando auditoría/logs minimizados
5. Corregir: código, configuración, contenido o permisos
6. Validar con pruebas de regresión
7. Documentar causa, impacto, resolución y ADR si corresponde
8. Comunicar a responsables si existieron datos reales (fuera de demo)
```

## 14.3 Playbooks mínimos

### Secreto expuesto

1. Revocar/rotar de inmediato la clave afectada.
2. Eliminar secreto de variables, logs y repositorio; revisar historial.
3. Verificar uso no autorizado en proveedor.
4. Ejecutar secret scanning y actualizar controles.
5. Documentar incidente.

### QR comprometido o acceso indebido

1. Revocar pase o todos los pases afectados.
2. Invalidar sesión si corresponde.
3. Revisar `qr_pass_accesses` y auditoría.
4. Corregir control de token/rol/ownership.
5. Ejecutar pruebas de QR nuevamente.

### Fuga/posible envío sensible a Gemini

1. Deshabilitar temporalmente `GeminiOrientationAdapter`.
2. Activar fallback completo.
3. Identificar payload/logs involucrados sin aumentar exposición.
4. Corregir filtro/DTO y añadir caso de prueba.
5. Rotar key si hay sospecha de compromiso técnico.

### Contenido de crisis desactualizado

1. Archivar/desactivar protocolo/contacto afectado.
2. Mostrar estado de mantenimiento o ruta general segura aprobada.
3. Validar datos institucionales antes de republicar.
4. Auditar cambio y actualizar fecha de revisión.

---

# 15. Checklist de seguridad antes de demostración

## 15.1 Aplicación y acceso

- [ ] Todas las rutas protegidas validan sesión en backend.
- [ ] RBAC probado para estudiante, psicólogo, revisor y admin.
- [ ] Ownership probado para evaluaciones, fichas, checklist y QR.
- [ ] Cookies configuradas correctamente para entorno demo.
- [ ] Login tiene rate limit y mensajes genéricos.
- [ ] No se muestran detalles de errores internos.

## 15.2 Datos y base de datos

- [ ] Solo existen datos sintéticos en entorno demo.
- [ ] Migraciones ejecutan desde base vacía.
- [ ] No hay secrets en DB, seeds o dumps.
- [ ] Índices/constraints QR, roles y unicidad funcionan.
- [ ] Backups demo, si existen, están controlados.

## 15.3 Evaluación, crisis y QR

- [ ] PHQ-9/GAD-7 se calculan en backend.
- [ ] Crisis se activa antes de Gemini.
- [ ] Pantalla de crisis funciona sin LLM.
- [ ] Contactos son ficticios claramente marcados o validados; no inventados como reales.
- [ ] QR contiene token opaco, no resultados/nombre.
- [ ] QR revocado/vencido no se consulta.
- [ ] Panel profesional exige rol autorizado.

## 15.4 LLM/RAG

- [ ] Gemini API key solo está en backend.
- [ ] InputSafetyPolicy bloquea crisis/PII/inyección.
- [ ] RAG usa solo contenido publicado/aprobado/vigente.
- [ ] OutputSafetyPolicy bloquea diagnóstico/medicación/contenido dañino.
- [ ] Fallback funciona al apagar/mockear Gemini.
- [ ] Red-team ejecutado y documentado.
- [ ] Logs no contienen prompts/respuestas sensibles completos.

## 15.5 Repositorio y despliegue

- [ ] `.env` está ignorado y `.env.example` no tiene valores reales.
- [ ] Dependencias revisadas y lockfile presente.
- [ ] CI ejecuta lint, test y build.
- [ ] HTTPS configurado en demo pública.
- [ ] Documentación de variables/despliegue actualizada.

---

# 16. Riesgos residuales

| Riesgo residual | Por qué permanece | Decisión/mitigación |
|---|---|---|
| Reglas de crisis incompletas | Un prototipo no puede cubrir todo lenguaje/contexto humano | Revisión profesional, rutas humanas y no depender del LLM. |
| Error del LLM pese a filtros | Modelos generativos no son completamente deterministas | Tareas limitadas, RAG, output filter, fallback y red-team. |
| Riesgo de uso indebido del QR | Estudiante puede mostrar/compartir QR | TTL, rol psicólogo, revocación y token opaco. |
| Dependencia de contenido validado | Sin revisión real, demo no debe presentarse como servicio clínico | Marcar demo/contenido pendiente y validar antes de piloto. |
| Datos registrados por cuentas | Cuentas reducen anonimato total | Minimización, consentimiento, roles y separación lógica. |
| Seguridad de infraestructura gratuita | Hosting/plataformas pueden tener límites | No usar datos reales; configurar secretos y controles mínimos. |
| Acceso físico a pantalla | Usuario puede estar en ambiente compartido | Privacidad visual, logout y no mostrar datos en URLs/notificaciones. |

---

# 17. Criterios de aceptación del documento

Este documento se considera aprobado si:

- [ ] Identifica activos, clasificación y fronteras de confianza.
- [ ] Incluye amenazas STRIDE y mitigaciones concretas.
- [ ] Define controles por frontend, backend, DB, QR, LLM y CI.
- [ ] Establece política de consentimiento, minimización y datos sintéticos.
- [ ] Prohíbe envío de datos sensibles reales a Gemini Free Tier.
- [ ] Define manejo de secretos, logs y respuesta a incidentes.
- [ ] Incluye checklist antes de demostración.
- [ ] Reconoce riesgos residuales y límites del prototipo.

---

# 18. Siguiente documento

El siguiente entregable será:

> **13-plan-de-pruebas-campusmente.md**

Definirá estrategia de QA, niveles de prueba, entornos, datos sintéticos, matriz de trazabilidad, criterios de entrada/salida, casos prioritarios y automatización para frontend, backend, QR, crisis y LLM.


---

# Políticas de demostración y autorización

Los identificadores de usuario y metadatos de auditoría son información personal minimizada, no datos anónimos. No guardar contenido de ficha, prompts personales o imágenes QR en logs. El acceso administrativo no permite leer información psicológica individual; asignarse roles clínicos requiere procedimiento de autorización y auditoría, no una elevación silenciosa.

La retirada de consentimiento QR invalida todos los pases ACTIVE/CONSULTED del usuario en la misma operación. La retirada del consentimiento LLM impide nuevas llamadas; la general impide nuevos tratamientos de datos sujetos a ese consentimiento. Desactivación/suspensión invalida sesiones y acceso a funciones. Cada consulta profesional comprueba rol activo y consentimiento vigente; las descargas propias también.

Para el entorno exclusivamente sintético: purga automática de previews a los diez minutos; sesiones según TTL y revocación; registros de idempotencia 24 horas; logs y auditoría demo 30 días; backups demo siete días. Fichas/evaluaciones sintéticas se reinician mediante un comando explícito de demo y pueden borrarse a petición del propietario según integridad. Estas duraciones son configuración técnica de demo, no política aprobada para datos reales. Antes de un piloto se debe definir retención, borrado físico, backups y responsabilidades con la institución.

La regeneración QR requiere autorización de propietario, clave AES fuera del DB, nonce único, tag y key_id. Prohibido exponer material cifrado o su clave en DTO. Rotar claves requiere recifrar pases aún vigentes o revocarlos explícitamente; nunca perder la protección del token para recuperar disponibilidad.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-11 | POR_IMPLEMENTAR | Contratos explícitos, estados de solicitud, cascade acceso y purga con evidencia. |
| AUD-24 | CORREGIDO_DOCUMENTALMENTE | Excluir sensado pasivo; permiso puntual explícito en panel, procesamiento local, sin conservar frames. |
| AUD-25 | CORREGIDO_DOCUMENTALMENTE | Toda escritura cookie POST/PUT/PATCH/DELETE con controles auth/bootstrap específicos. |
| AUD-27 | PENDIENTE_DECISION | DEC-P03 explicita tratamientos bloqueados y lectura propia; no prometer borrado por revocar; probar cascadas. |
| AUD-30 | POR_IMPLEMENTAR | Min10 distintos solo demo; suprimir complementos/filtros peligrosos y aplicar mismo control CSV. |
| AUD-34 | POR_IMPLEMENTAR | Guía fija versionada en runtime; DB ausente mensaje limitado sincero; mantener sesión requerida en Fase 1. |
| AUD-36 | PENDIENTE_VALIDACION | Tareas VAL reales separadas; no inventar firma/revisor/licencia ni publicar para piloto con sintéticos. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
