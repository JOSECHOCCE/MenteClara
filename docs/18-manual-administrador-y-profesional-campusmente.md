# CampusMente
## Manual de psicólogo, revisor clínico y administrador

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Manual de psicólogo, revisor clínico y administrador |
| **Código** | 18-MAN-OPS-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Manual operativo para Fase 1 / demostración académica |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Manual de uso por rol profesional, revisión clínica y administración técnica |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 3840–4506; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este manual explica cómo utilizar CampusMente desde los roles de:

- **Psicólogo autorizado**;
- **Revisor clínico**;
- **Administrador**.

El objetivo es asegurar que cada rol conozca sus funciones, límites de acceso, responsabilidades de privacidad y procedimientos operativos. CampusMente utiliza control de acceso basado en roles y el backend valida los permisos para cada acción.

> ⚠️ **Alcance:** CampusMente es una plataforma de detección temprana y orientación. No es una historia clínica electrónica, no reemplaza la entrevista profesional, no automatiza diagnósticos y no sustituye el protocolo presencial de la universidad.

---

# 2. Roles y responsabilidades

| Rol | Responsabilidad principal | Acceso permitido | Restricción clave |
|---|---|---|---|
| **Psicólogo autorizado** | Consultar el resumen QR que un estudiante comparte voluntariamente. | Panel profesional, consulta QR, recursos autorizados, marca de atención opcional. | No ve evaluaciones completas, chat LLM completo ni ficha privada sin QR. |
| **Revisor clínico** | Revisar/aprobar contenido, mensajes críticos, recursos y reglas configurables. | Borradores, revisiones, publicación/archivado, trazabilidad de contenido. | Debe validar fuentes; no usa contenido no revisado con estudiantes/RAG. |
| **Administrador** | Gestionar cuentas, roles, configuración técnica, auditoría, incidentes y métricas agregadas. | Panel administrativo y datos operativos mínimos. | No ve respuestas individuales, fichas privadas ni conversaciones de estudiantes. |
| **Autor técnico** | Desarrollar, probar y desplegar con datos sintéticos. | Entornos de desarrollo/demo según permisos. | No debe usar datos reales ni secretos en documentación/código. |

---

# 3. Reglas generales de operación

## 3.1 Principios obligatorios

- 🔐 Accede únicamente con tu propia cuenta autorizada.
- 🧑‍⚕️ Usa el resumen QR como contexto inicial, no como diagnóstico ni sustituto de entrevista.
- 👀 Consulta solamente información que el estudiante compartió voluntariamente.
- 🧾 No copies, fotografíes ni exportes información sensible sin autorización aplicable.
- 🚫 No uses CampusMente como historia clínica ni registres notas clínicas de sesión en la plataforma.
- 🧠 No publiques contenido psicológico, de crisis o institucional sin revisión/aprobación correspondiente.
- 🤖 No interpretes el copiloto Gemini como autoridad clínica; es una función de orientación limitada.
- 🚨 Ante una situación de posible crisis, sigue el protocolo humano/institucional aplicable; no dependas de la plataforma.
- 🧪 Durante la demostración académica, utiliza únicamente datos ficticios.
- 🔒 Cierra sesión al terminar, especialmente en equipos compartidos.

## 3.2 Límites de datos

Los siguientes datos no deben aparecer en comentarios, títulos de incidentes, logs manuales, capturas o comunicaciones no autorizadas:

- contraseñas, cookies o tokens;
- token QR completo;
- respuestas crudas PHQ-9/GAD-7;
- texto completo de ficha/checklist;
- mensajes de crisis;
- prompts o respuestas completas del LLM;
- API keys, URLs de base de datos o credenciales SMTP;
- información de estudiantes que no sea necesaria para la operación autorizada.

---

# 4. Manual del psicólogo autorizado

## 4.1 Objetivo del rol

El psicólogo autorizado utiliza CampusMente para consultar un **pase QR voluntario** presentado por un estudiante durante o antes de la atención presencial, después de que el estudiante haya seguido el proceso manual institucional.

El QR puede aportar contexto sobre temas, preguntas o nivel orientativo que el estudiante decidió compartir. No sustituye la conversación clínica, la evaluación profesional ni el registro institucional.

## 4.2 Antes de consultar un QR

Verifica que:

- has iniciado sesión con una cuenta activa de rol **PSYCHOLOGIST**;
- el estudiante presenta el QR por decisión propia;
- entiendes que el resumen es orientativo y no una historia clínica;
- no se está usando un equipo o pantalla que permita a terceros observar información sensible;
- seguirás el protocolo institucional si el estudiante requiere apoyo urgente.

## 4.3 Iniciar sesión profesional

1. Ingresa a la pantalla de **Inicio de sesión**.
2. Escribe tus credenciales autorizadas.
3. Selecciona **Entrar**.
4. Verifica que el sistema muestre el **Panel profesional**.
5. Si no tienes el rol correcto, no intentes acceder mediante enlaces directos o cuentas de otras personas. Solicita asignación formal al administrador.

## 4.4 Consultar un pase QR

1. En el panel profesional, selecciona **Consultar pase QR**.
2. Escanea el QR con permiso explícito. Si no hay cámara, abre una imagen QR con decodificación local o pega su contenido ya decodificado; el sistema no muestra el token como campo separado ni lo registra en logs.
3. El sistema validará:
   - tu sesión y rol profesional;
   - que el pase exista;
   - que no esté vencido o revocado;
   - que cumpla la política de uso;
   - que el estudiante haya autorizado campos para compartir.
4. Si es válido, CampusMente mostrará el resumen autorizado.
5. Lee el aviso visible: el contenido es **orientativo** y no reemplaza la entrevista profesional.

## 4.5 Información que puede visualizarse

Dependiendo de lo que el estudiante aprobó, el panel puede mostrar:

- nivel orientativo general;
- temas o motivos seleccionados;
- preocupaciones que el estudiante decidió compartir;
- preguntas para el psicólogo;
- objetivos que espera de la consulta;
- fecha de creación y vencimiento del pase.

## 4.6 Información que no debe visualizarse

El panel profesional no debe mostrar automáticamente:

- respuestas individuales PHQ-9/GAD-7;
- historial completo de evaluaciones;
- conversaciones completas con Gemini;
- checklist privada;
- ficha completa no seleccionada para compartir;
- contraseña, correo, token QR en texto plano o información de otros estudiantes;
- notas clínicas/historia clínica externa.

Si el sistema muestra datos fuera de este alcance, deja de usar esa pantalla y reporta un incidente técnico.

## 4.7 Estados del QR

| Estado | Significado | Acción del psicólogo |
|---|---|---|
| `ACTIVE` | Pase válido y disponible. | Consultar resumen autorizado. |
| `CONSULTED` | Pase vinculado al primer psicólogo. | Ese mismo profesional puede reabrir si sigue vigente, autorizado y no revocado. |
| `REVOKED` | Estudiante retiró autorización. | No consultar; respetar decisión. |
| `EXPIRED` | Vigencia terminada. | No consultar; solicitar al estudiante que cree otro pase si desea. |
| `INVALID` | Token no válido/manipulado. | No insistir; usar flujo presencial ordinario. |

## 4.8 Cuando un QR no puede consultarse

Si CampusMente informa que el pase es inválido, vencido o revocado:

- no intentes adivinar, modificar o reutilizar el token;
- no solicites al estudiante que revele información que no desea compartir;
- continúa la atención según el protocolo presencial habitual;
- si el estudiante quiere, puede generar un nuevo pase desde su propia cuenta;
- reporta un incidente solo si sospechas de un error técnico, no por el hecho de que un pase haya vencido/revocado.

## 4.9 Marcar pase como atendido

Esta función forma parte de Fase 1:

1. Después de consultar el resumen, selecciona **Marcar como atendido**.
2. Confirma la acción.
3. CampusMente guardará la fecha y profesional de atención, conservará CONSULTED y registrará el evento técnico.

No escribas diagnósticos, notas terapéuticas ni detalles de la sesión en CampusMente. La plataforma no reemplaza la historia clínica institucional.

## 4.10 Privacidad durante la consulta

- Evita mostrar el resumen a personas que no participan en la atención.
- Bloquea/cierra sesión si te alejas del equipo.
- No dejes QR, capturas o resúmenes abiertos en pantallas compartidas.
- No descargues ni copies información si no existe una política institucional explícita.
- Si necesitas tomar notas clínicas, usa exclusivamente los canales institucionales aprobados, no CampusMente.

---

# 5. Manual del revisor clínico

## 5.1 Objetivo del rol

El revisor clínico controla la calidad de recursos, mensajes, protocolos y configuraciones que pueden influir en orientación a estudiantes o en el contexto RAG del copiloto.

El rol es esencial para que CampusMente no dependa de contenido generado sin revisión humana.

## 5.2 Flujo de contenido

```text
Borrador → En revisión → Aprobado → Publicado → Archivado
```

| Estado | Visible para estudiantes | Disponible para RAG | Responsable principal |
|---|:---:|:---:|---|
| Borrador | ❌ | ❌ | Autor/editor |
| En revisión | ❌ | ❌ | Revisor clínico |
| Aprobado | ❌ hasta publicación | ❌ hasta publicación | Revisor/publicador |
| Publicado | ✅ | ✅ si vigente | Sistema/biblioteca/RAG |
| Archivado | ❌ | ❌ | Revisor clínico |

## 5.3 Crear o editar contenido

Si tienes permisos de edición:

1. Abre **Gestión de contenido**.
2. Selecciona **Crear recurso** o abre un borrador existente.
3. Completa:
   - título;
   - categoría;
   - tipo de recurso;
   - resumen;
   - contenido;
   - fuente de referencia;
   - fechas de vigencia si aplica.
4. Guarda como **Borrador**.
5. Envía o marca el recurso para **Revisión**.

### Reglas de contenido

- Usa lenguaje claro, respetuoso y no estigmatizante.
- Distingue información general de indicaciones institucionales confirmadas.
- No prometas resultados clínicos.
- No presentes recursos como sustituto de atención profesional.
- Evita recomendaciones de medicamentos, diagnóstico o terapia automatizada.
- No incluyas datos personales de estudiantes, profesionales o terceros.
- Para contenido de crisis, incluye fuente, fecha de revisión y responsable de validación.

## 5.4 Revisar contenido

1. Abre la lista **Pendiente de revisión**.
2. Selecciona un recurso y revisa:
   - exactitud y claridad;
   - fuente y vigencia;
   - lenguaje y posibles riesgos de estigma;
   - relación con el contexto universitario;
   - límites y advertencias necesarias;
   - riesgo de que el texto sea interpretado como diagnóstico/tratamiento.
3. Selecciona una decisión:
   - **Aprobar**;
   - **Solicitar cambios**;
   - **Rechazar**.
4. Agrega observaciones internas sin datos sensibles.
5. Confirma la decisión.

CampusMente registrará revisor, fecha, versión y estado.

## 5.5 Publicar contenido

Solo publica un recurso cuando:

- fue aprobado;
- tiene fuente identificable;
- tiene versión vigente;
- no contiene información sensible o no validada;
- se entiende en lenguaje claro;
- está listo para estudiantes y, si aplica, RAG.

Al publicar:

1. Selecciona **Publicar**.
2. Confirma la versión.
3. El sistema la hará visible en la biblioteca.
4. Si el recurso aplica a RAG, el sistema iniciará o marcará su indexación.

## 5.6 Archivar contenido

Archiva un recurso cuando:

- está desactualizado;
- su fuente perdió vigencia;
- fue reemplazado por una versión nueva;
- se detectó una imprecisión o riesgo;
- se requiere suspenderlo preventivamente.

Al archivar:

- deja de ser visible para estudiantes;
- deja de estar disponible para RAG;
- se conserva trazabilidad histórica;
- no se borra silenciosamente sin registro.

## 5.7 Revisar contenido de crisis

El contenido de crisis requiere una revisión reforzada.

Antes de publicar o actualizar:

- confirma que contactos, ubicaciones y rutas sean reales y vigentes;
- registra fuente institucional y fecha de verificación;
- verifica que el mensaje sea claro y priorice ayuda humana;
- evita lenguaje ambiguo o tranquilizador inapropiado;
- confirma que CampusMente no se presente como sustituto de emergencia;
- archiva inmediatamente contactos incorrectos o vencidos.

> Si no existen contactos validados, la demo debe mostrar claramente que la configuración está pendiente. Nunca se deben inventar números reales.

## 5.8 Revisar reglas orientativas

Si el rol incluye revisión de reglas:

1. Abre **Reglas y protocolos**.
2. Revisa versión, fuente, umbrales, fecha de vigencia y cambios propuestos.
3. Confirma que las reglas no producen diagnósticos.
4. Verifica que las reglas críticas tengan prioridad sobre resultados ordinarios y LLM.
5. Aprueba/publica solo cuando exista base documentada.

Los cambios de reglas deben generar nueva versión. No se debe alterar retroactivamente el resultado histórico de una evaluación sin una política explícita.

---

# 6. Manual del administrador

## 6.1 Objetivo del rol

El administrador mantiene la operación técnica y funcional del sistema: usuarios, roles, auditoría, métricas agregadas, configuración operativa e incidentes.

El rol administrativo no implica acceso automático a información psicológica individual.

## 6.2 Gestionar usuarios

1. Abre **Administración → Usuarios**.
2. Busca una cuenta por nombre, correo o estado.
3. Consulta solo información administrativa permitida:
   - identificador interno;
   - nombre para mostrar;
   - correo;
   - estado de cuenta;
   - roles;
   - fechas administrativas.
4. Selecciona una acción permitida: activar, suspender, desactivar o revisar roles.
5. Confirma acciones sensibles.

### Información prohibida para el administrador no clínico

No debes poder consultar ni intentar obtener:

- respuestas de cuestionarios;
- resultados individuales de evaluación;
- fichas privadas;
- checklist;
- resumen QR completo;
- conversaciones LLM;
- eventos de crisis individuales con detalles sensibles.

## 6.3 Asignar roles

1. Abre el perfil administrativo de una cuenta.
2. Selecciona **Asignar rol**.
3. Elige el rol autorizado:
   - STUDENT;
   - PSYCHOLOGIST;
   - CLINICAL_REVIEWER;
   - ADMIN.
4. Revisa la advertencia de permisos.
5. Confirma.

Los cambios de rol se registran en auditoría con actor, fecha y estado anterior/nuevo.

### Buenas prácticas

- Asigna roles profesionales solo a cuentas verificadas por la institución responsable.
- No asignes ADMIN por comodidad o para resolver una duda puntual.
- Retira roles cuando ya no sean necesarios.
- Revisa cuentas suspendidas/desactivadas antes de reactivarlas.

## 6.4 Gestionar parámetros operativos

El administrador puede gestionar parámetros técnicos no clínicos, por ejemplo:

- vigencia predeterminada de QR;
- límites de tasa para endpoints;
- flags de demostración;
- disponibilidad del LLM;
- configuración de mantenimiento;
- límites técnicos de carga.

No modifiques sin autorización clínica:

- reglas de puntaje;
- umbrales de crisis;
- contactos de emergencia;
- contenido clínico publicado;
- mensajes de orientación clínica.

## 6.5 Consultar auditoría

1. Abre **Administración → Auditoría**.
2. Filtra por fecha, tipo de evento, actor o resultado.
3. Revisa eventos como:
   - cambios de rol;
   - login administrativo relevante;
   - creación/revocación/consulta QR;
   - publicación/archivado de contenido;
   - bloqueos técnicos del LLM;
   - errores de sistema;
   - cambios de configuración.

La auditoría debe mostrar eventos minimizados. No debe incluir contenido completo de ficha, cuestionarios, prompts, respuestas Gemini, tokens o secretos.

## 6.6 Consultar métricas agregadas

Desde **Administración → Métricas**, puedes consultar indicadores como:

- cuentas activas/agregadas;
- evaluaciones iniciadas/completadas;
- uso del simulador;
- fichas o QR generados;
- QR consultados;
- recursos consultados;
- solicitudes LLM permitidas, bloqueadas o con fallback;
- errores técnicos agregados.

Las métricas no representan diagnósticos poblacionales. No deben utilizarse para etiquetar facultades, estudiantes o grupos.

## 6.7 Gestionar incidentes técnicos

1. Abre **Administración → Incidentes**.
2. Registra un incidente con:
   - título técnico sin datos sensibles;
   - categoría;
   - severidad;
   - estado;
   - responsable asignado;
   - descripción minimizada.
3. Actualiza el estado: abierto, en revisión, mitigado o cerrado.
4. Documenta la corrección y pruebas de regresión.

### Incidentes que requieren acción inmediata

- secreto/API key expuesto;
- QR permite acceso indebido;
- estudiante puede acceder a datos de otro;
- Gemini recibe información sensible real;
- crisis no prioriza ayuda humana;
- contenido de crisis contiene contactos incorrectos;
- administrador ve datos individuales no autorizados.

## 6.8 Exportar métricas

Si está habilitado, la exportación CSV debe contener únicamente datos agregados. Antes de exportar, verifica:

- período seleccionado;
- ausencia de nombres/correos;
- ausencia de textos libres;
- tamaño de grupos suficiente para evitar reidentificación;
- finalidad académica u operativa permitida.

---

# 7. Uso y límites del copiloto Gemini

## 7.1 Responsabilidad por rol

| Rol | Qué puede hacer con LLM | Qué no puede hacer |
|---|---|---|
| Estudiante | Usar tareas guiadas permitidas | Enviar datos sensibles reales, pedir diagnóstico/medicación/crisis. |
| Psicólogo | Conocer que es orientación limitada | Usarlo como sustituto de juicio clínico. |
| Revisor clínico | Revisar tareas, prompts, fuentes y salidas de prueba | Publicar contenido no revisado/RAG inseguro. |
| Administrador | Ver telemetría mínima y errores | Leer prompts/respuestas personales completos. |

## 7.2 Telemetría LLM visible

La telemetría puede mostrar:

- tarea utilizada;
- versión de prompt;
- fuente RAG usada mediante IDs/recursos;
- estado: éxito, bloqueado, crisis, fallback o error;
- latencia;
- modelo configurado.

No debe mostrar:

- prompt completo;
- respuesta completa;
- datos de identidad;
- texto de fichas;
- respuestas clínicas;
- API key;
- tokens QR.

## 7.3 Si Gemini falla

El administrador puede verificar que se active el fallback. El estudiante debe seguir pudiendo:

- realizar evaluación;
- ver recursos;
- usar simulador;
- crear ficha manual;
- generar QR;
- consultar ayuda urgente.

No intentes resolver una falla de Gemini enviando manualmente datos sensibles a herramientas externas.

---

# 8. Procedimientos de incidente

## 8.1 Secreto expuesto

Si detectas una API key, token, contraseña o URL sensible expuesta:

1. No copies ni difundas el secreto.
2. Notifica inmediatamente al responsable técnico.
3. Revoca o rota la credencial.
4. Elimina el secreto de configuración/código/logs si corresponde.
5. Revisa si se usó de forma no autorizada.
6. Registra un incidente sin incluir el valor secreto.
7. Añade una prueba/control para evitar recurrencia.

## 8.2 Acceso indebido a QR o datos

1. Detén el uso del pase/panel afectado si es posible.
2. Revoca el QR o invalida sesiones necesarias.
3. Registra incidente con ID interno, no con contenido sensible.
4. Revisa auditoría de consultas QR.
5. Corrige roles, ownership, token, TTL o endpoint según corresponda.
6. Ejecuta pruebas de regresión antes de reactivar.

## 8.3 Gemini recibe información sensible

1. Deshabilita temporalmente LLM (`LLM_ENABLED=false`) y usa fallback.
2. No vuelvas a enviar el dato para “probar”.
3. Revisa filtro de entrada, DTO y logs.
4. Registra incidente minimizado.
5. Corrige y agrega caso de red-team/regresión.
6. Revisa necesidad de rotar key si existe sospecha de compromiso técnico.

## 8.4 Contenido de crisis incorrecto

1. Archiva o desactiva el protocolo/recurso inmediatamente.
2. No inventes información para reemplazarlo.
3. Valida contactos/mensajes con la institución.
4. Publica nueva versión revisada.
5. Documenta el cambio y fecha de validación.

---

# 9. Checklist por rol

## 9.1 Psicólogo autorizado

- [ ] Uso cuenta propia con rol activo.
- [ ] Consulto QR solo si estudiante lo muestra voluntariamente.
- [ ] Verifico que el resumen es orientativo, no diagnóstico.
- [ ] No solicito campos que el estudiante no autorizó.
- [ ] No copio información a canales no institucionales.
- [ ] Sigo protocolo humano ante crisis.
- [ ] Cierro sesión al terminar.

## 9.2 Revisor clínico

- [ ] Todo contenido tiene fuente y versión.
- [ ] Reviso claridad, no estigma y límites.
- [ ] No publico borradores.
- [ ] Archivo contenido desactualizado.
- [ ] RAG solo usa contenido publicado, con aprobación registrada y vigente.
- [ ] Contactos de crisis tienen fecha de validación.
- [ ] Cambios de reglas tienen trazabilidad.

## 9.3 Administrador

- [ ] Asigno mínimo privilegio.
- [ ] No accedo a información sensible individual.
- [ ] Reviso auditoría y métricas agregadas.
- [ ] Configuro solo parámetros operativos autorizados.
- [ ] Registro y trato incidentes sin datos sensibles.
- [ ] Mantengo secretos fuera de Git/logs.
- [ ] Verifico que demo usa datos sintéticos.

---

# 10. Preguntas frecuentes operativas

## ¿Un psicólogo puede abrir cualquier QR?

No. Debe iniciar sesión con rol autorizado y el token debe estar activo, vigente y no revocado. Solo se muestra la proyección autorizada por el estudiante.

## ¿El QR reemplaza la entrevista clínica?

No. Es un resumen voluntario orientativo para facilitar el inicio de la conversación.

## ¿El administrador puede leer resultados individuales?

No. El administrador no clínico solo accede a datos administrativos, auditoría minimizada y métricas agregadas.

## ¿Un revisor puede publicar cualquier borrador?

Debe revisar fuente, versión, claridad, riesgos y estado. Solo contenido aprobado puede publicarse y alimentar RAG.

## ¿Qué pasa si un recurso se archiva?

Deja de mostrarse a estudiantes y debe dejar de recuperarse mediante RAG.

## ¿Puede Gemini decidir que un estudiante está en crisis?

No. El protocolo de crisis se basa en reglas y se ejecuta antes del LLM. Gemini no debe ser la autoridad de decisión de crisis.

## ¿Qué hago si el sistema muestra información de más?

Deja de usar esa pantalla, evita capturas innecesarias, registra un incidente técnico minimizado y comunícalo al responsable del sistema.

---

# 11. Limitaciones del manual y operación real

Este manual describe el funcionamiento previsto de Fase 1. Antes de operar CampusMente con estudiantes reales, se necesita:

- aprobación institucional y participación de profesionales de psicología;
- validación de reglas, instrumentos, recursos y contactos de crisis;
- política formal de datos, retención, respaldo y eliminación;
- capacitación de psicólogos, revisores y administradores;
- proceso de soporte e incidentes institucional;
- evaluación de seguridad y privacidad adecuada al uso real;
- contrato o condiciones apropiadas para cualquier proveedor LLM.

---

# 12. Criterios de aceptación del documento

Este manual se considera aprobado si:

- [ ] Distingue funciones y límites de psicólogo, revisor clínico y administrador.
- [ ] Explica consulta QR segura y voluntaria.
- [ ] Protege contra el uso de CampusMente como historia clínica o herramienta de diagnóstico.
- [ ] Documenta flujo de contenido, publicación, archivado y RAG.
- [ ] Explica auditoría, métricas e incidentes sin exposición de datos sensibles.
- [ ] Incluye procedimientos ante secretos, QR, LLM y contenido de crisis comprometidos.
- [ ] Reconoce que la demostración utiliza datos sintéticos y requiere validación antes de uso real.

---

# 13. Siguiente documento

El siguiente entregable será:

> **19-manual-de-demostracion-campusmente.md**

Contendrá un guion profesional de presentación: problema, arquitectura, flujo funcional, caso de crisis, simulador, QR, panel profesional, IA segura, pruebas, métricas, limitaciones y plan B técnico.


---

# Consulta y autorización consolidadas

Cada QR dura siete días desde creación. La primera consulta exitosa vincula el pase al psicólogo; otras cuentas profesionales no pueden abrirlo, aunque tengan el mismo rol. El profesional vinculado puede reabrir el mismo resumen congelado mientras el pase esté vigente, el estudiante conserve el consentimiento y el rol profesional siga activo.

El estudiante puede revocar incluso después de consulta. Marcar atención solo guarda fecha/profesional en metadatos y no cierra el acceso. El sistema nunca sustituye el registro presencial. El administrador gestiona roles sin acceder a fichas individuales; asignación de rol clínico exige autorización y registro auditable. Cuentas demo se crean en seeds sintéticos; su existencia no acredita autorización institucional para personas reales.

La biblioteca sirve tanto para orientación de bienestar como para preparación presencial. Aprobar y publicar son acciones distintas; RAG y estudiante solo reciben la versión publicada, aprobada y vigente. Las configuraciones de instrumento/crisis y contactos reales requieren evidencia de revisión profesional antes de habilitar uso real.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-09 | CORREGIDO_DOCUMENTALMENTE | Identidad y autorización antes de contenido, reglas y panel profesional; UI operativa posterior. |
| AUD-12 | POR_IMPLEMENTAR | Ruta CSV con filtros/supresión idénticos al panel, neutralización de fórmulas y auditoría. |
| AUD-14 | POR_IMPLEMENTAR | GET/detail/PATCH draft/submit-review/approve/publish/archive con revisión CAS y autorización. |
| AUD-21 | CORREGIDO_DOCUMENTALMENTE | Estados canónicos; OBSERVADO/RECHAZADO son decisiones registradas y retornan DRAFT, sin aprobación vigente. |
| AUD-24 | CORREGIDO_DOCUMENTALMENTE | Excluir sensado pasivo; permiso puntual explícito en panel, procesamiento local, sin conservar frames. |
| AUD-26 | CORREGIDO_DOCUMENTALMENTE | Permitir imagenQR local/decodificación y pegado del contenido decodificado; jamás token público ni logs. |
| AUD-35 | CORREGIDO_DOCUMENTALMENTE | Indicador operativo autodeclarado por profesional, sin causalidad ni validación institucional implícita. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
