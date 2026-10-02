# CampusMente
## Manual de usuario para estudiantes

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Manual de usuario para estudiantes |
| **Código** | 17-MAN-EST-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Manual funcional para Fase 1 / demostración académica |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Manual inicial para el uso de CampusMente desde la perspectiva del estudiante |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 16263–16953; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Bienvenida

**CampusMente** es una plataforma web de detección temprana y orientación psicológica para estudiantes universitarios. Su objetivo es ayudarte a reconocer posibles señales relacionadas con tu bienestar, encontrar información clara y prepararte para acercarte al servicio presencial de psicología de tu universidad.

CampusMente puede ayudarte a:

- realizar una evaluación orientativa con cuestionarios estructurados;
- entender que un resultado no es un diagnóstico;
- conocer cómo funciona la primera visita presencial;
- preparar preguntas o temas que quieras conversar;
- crear un resumen voluntario mediante QR para compartir con el psicólogo;
- consultar recursos de orientación;
- usar un copiloto de IA limitado para tareas permitidas;
- encontrar rutas de ayuda urgente cuando corresponda.

> ⚠️ **Importante:** CampusMente no reemplaza a un psicólogo, no realiza diagnósticos, no prescribe medicamentos y no sustituye la atención de emergencia.

---

# 2. Antes de empezar

## 2.1 Requisitos

Para usar las funciones personales de CampusMente necesitas:

- un navegador actualizado en computadora o celular;
- conexión a internet para acceder a la plataforma;
- una cuenta registrada con correo electrónico válido;
- leer y aceptar el consentimiento informado vigente;
- usar información propia y evitar compartir datos de otras personas.

## 2.2 Datos de demostración

Durante la presentación académica del proyecto, CampusMente utilizará datos ficticios. La pantalla puede mostrar el aviso:

> **Entorno de demostración: se utilizan datos ficticios.**

No ingreses información real sensible en un entorno de demostración.

## 2.3 Privacidad básica

CampusMente está diseñado para que mantengas control sobre tu información:

- tus evaluaciones, fichas y checklist son privadas por defecto;
- un psicólogo solo puede ver un resumen si tú generas y muestras voluntariamente un QR activo;
- el QR no contiene tu nombre, correo ni resultados en texto plano;
- puedes revocar un QR en cualquier momento para impedir consultas futuras;
- el copiloto de IA tiene límites y no debe recibir datos personales o información sensible real.

---

# 3. Crear una cuenta e iniciar sesión

## 3.1 Crear cuenta

1. Ingresa a la página principal de CampusMente.
2. Selecciona **Crear cuenta**.
3. Completa los siguientes datos:
   - nombre para mostrar;
   - correo electrónico válido;
   - contraseña segura.
4. Revisa la información y selecciona **Registrarme**.
5. El sistema creará tu cuenta con el rol de **Estudiante**.

### Recomendaciones para contraseña

- Usa una contraseña que no compartas con otras personas.
- Combina letras, números y símbolos cuando la política lo solicite.
- No uses tu nombre, fecha de nacimiento o información fácil de adivinar.
- No escribas tu contraseña en chats, fichas, cuestionarios o el copiloto de IA.

## 3.2 Iniciar sesión

1. Selecciona **Iniciar sesión**.
2. Ingresa tu correo y contraseña.
3. Selecciona **Entrar**.
4. Si los datos son correctos, ingresarás a tu panel de estudiante.

Por seguridad, CampusMente puede mostrar un mensaje general si el correo o contraseña no coinciden. Esto ayuda a proteger las cuentas.

## 3.3 Cerrar sesión

1. Abre el menú de perfil.
2. Selecciona **Cerrar sesión**.
3. Confirma si el sistema lo solicita.

Cierra sesión si utilizas una computadora compartida o pública.

## 3.4 Recuperar contraseña

La recuperación de contraseña forma parte de Fase 1:

1. En la pantalla de inicio de sesión, selecciona **Olvidé mi contraseña**.
2. Ingresa tu correo.
3. Revisa las instrucciones enviadas al correo, si corresponde.
4. Crea una nueva contraseña mediante el enlace temporal.

Por seguridad, el sistema no confirmará públicamente si un correo existe o no.

---

# 4. Consentimiento informado

Antes de usar una evaluación, generar un QR o utilizar el copiloto de orientación, CampusMente te mostrará un consentimiento informado.

## 4.1 Qué debes revisar

Lee con atención:

- el propósito de CampusMente;
- qué funciones puede realizar;
- qué funciones no realiza;
- qué datos se almacenan para las funcionalidades elegidas;
- cómo funciona el QR voluntario;
- los límites del copiloto de IA;
- qué ocurre si se detecta una señal que requiere ayuda urgente;
- cómo revocar determinados consentimientos para uso futuro.

## 4.2 Aceptar el consentimiento

1. Lee el contenido completo.
2. Marca la opción de aceptación explícita.
3. Selecciona **Aceptar y continuar**.
4. CampusMente registrará la versión, fecha y hora de tu aceptación.

No se activarán funciones sensibles sin consentimiento vigente.

## 4.3 Revocar consentimiento

Dependiendo de la función, puedes revocar un consentimiento desde tu perfil o configuración. Antes de hacerlo, CampusMente te explicará el efecto de la decisión.

Ejemplo: al revocar el consentimiento de compartir mediante QR, los pases activos pueden quedar revocados o inaccesibles según la política del sistema.

---

# 5. Realizar una evaluación orientativa

## 5.1 Qué evalúa CampusMente

CampusMente puede mostrar cuestionarios estructurados como:

- **PHQ-9:** orientado a identificar frecuencia de síntomas relacionados con estado de ánimo durante las últimas dos semanas.
- **GAD-7:** orientado a identificar frecuencia o severidad de síntomas asociados a ansiedad durante las últimas dos semanas.
- preguntas complementarias sobre sueño, estrés académico, concentración, apoyo social u otros temas de bienestar.

> 🧠 Estos instrumentos ayudan a detectar señales orientativas. **No son un diagnóstico.** Solo un profesional puede realizar una evaluación clínica integral.

## 5.2 Iniciar la evaluación

1. Desde el panel principal, selecciona **Realizar evaluación**.
2. Lee el aviso sobre el carácter orientativo.
3. Responde las preguntas con sinceridad, según el periodo indicado en cada instrumento.
4. Usa las opciones disponibles para cada pregunta.
5. Si una pregunta complementaria lo permite y no deseas responder, selecciona **Prefiero no responder**.
6. Revisa tu progreso en el indicador de pasos.
7. Al final, revisa y selecciona **Enviar evaluación**.

## 5.3 Recomendaciones al responder

- Responde pensando en tu experiencia personal durante el periodo que indica la pregunta.
- No intentes obtener un resultado específico.
- No respondas por otra persona.
- Si te sientes incómodo/a, puedes detenerte y buscar apoyo humano.
- Si seleccionas una respuesta que activa una señal de seguridad, CampusMente priorizará una guía de ayuda urgente.

## 5.4 Resultado orientativo

Si no se activa una ruta de crisis, CampusMente mostrará:

- un nivel orientativo por instrumento;
- una explicación clara y no diagnóstica;
- sugerencias de recursos o siguientes acciones;
- acceso al simulador de primera visita;
- posibilidad de preparar una ficha privada.

Ejemplo de lenguaje esperado:

> “Tus respuestas muestran señales que podrían beneficiarse de una evaluación profesional. Este resultado es orientativo y no reemplaza una consulta con psicología.”

CampusMente **no** debe decir frases como:

> “Tienes depresión.”

## 5.5 Historial de evaluaciones

Si la función está habilitada, desde tu panel podrás consultar evaluaciones anteriores. Solo tú puedes acceder a ese historial desde tu cuenta.

El historial sirve para revisar resultados orientativos previos; no debe utilizarse para autodiagnóstico.

---

# 6. Ayuda urgente y protocolo de crisis

## 6.1 Cuándo usar esta opción

Si sientes que necesitas ayuda humana inmediata, selecciona el botón:

> **Necesito ayuda urgente**

No necesitas completar una evaluación para utilizar esta opción.

## 6.2 Qué hará CampusMente

Cuando se activa una señal crítica o eliges ayuda urgente, CampusMente:

1. detiene el flujo ordinario;
2. no continúa con una conversación normal del copiloto de IA;
3. muestra un mensaje claro que prioriza ayuda humana;
4. presenta contactos y rutas de ayuda configurados/validados;
5. recuerda que la plataforma no reemplaza atención de emergencia.

## 6.3 Importante

- No esperes una respuesta del chatbot en una situación urgente.
- Busca apoyo de una persona de confianza, profesional o servicio de emergencia según las rutas disponibles.
- Los contactos mostrados deben ser verificados por la universidad antes de uso real.
- En una demostración, algunos contactos pueden aparecer como datos ficticios o pendientes de configuración. No los uses como contactos reales.

---

# 7. Consultar recursos y biblioteca

La sección **Recursos** contiene información aprobada o preparada para orientación sobre:

- ansiedad y estrés académico;
- sueño y concentración;
- información general sobre síntomas depresivos;
- preparación para una primera consulta;
- preguntas frecuentes;
- proceso de atención presencial;
- ayuda urgente.

## 7.1 Cómo consultar un recurso

1. En el menú, selecciona **Recursos**.
2. Usa categorías o el buscador para encontrar un tema.
3. Selecciona una tarjeta de recurso.
4. Lee el contenido, su fecha/versión o fuente cuando esté disponible.
5. Usa las acciones sugeridas: abrir simulador, crear checklist o preparar ficha.

Los recursos no reemplazan la atención profesional. Si algo te preocupa, considera acercarte al servicio de psicología.

---

# 8. Simulador de primera visita

El simulador es una función diferencial de CampusMente. Sirve para reducir la incertidumbre sobre el proceso presencial de atención psicológica en la universidad.

## 8.1 Qué recorrido muestra

El flujo que muestra CampusMente es:

```text
1. Acudir al encargado de registro/atención.
2. Solicitar el servicio de psicología.
3. Registrarse manualmente según orden de llegada.
4. Acudir o ser derivado a enfermería.
5. Pasar por el triaje institucional.
6. Esperar el llamado correspondiente.
7. Acudir al servicio de psicología.
```

> 📌 CampusMente no reserva citas digitales, no modifica el orden de llegada y no reemplaza el registro presencial obligatorio.

## 8.2 Cómo usar el simulador

1. Selecciona **Conocer mi primera visita** desde el panel o desde el resultado de evaluación.
2. Recorre las etapas una por una o abre directamente la etapa que te genera dudas.
3. Lee qué puede ocurrir en cada paso.
4. Selecciona escenarios como:
   - “Me da vergüenza solicitar ayuda”.
   - “No sé qué decir al encargado”.
   - “No sé qué ocurrirá en enfermería”.
   - “Tengo miedo de que me juzguen”.
   - “No sé cómo empezar a hablar con el psicólogo”.
5. Revisa las sugerencias y frases opcionales.
6. Crea una checklist o ficha si lo deseas.

## 8.3 Frases sugeridas

Las frases del simulador son opciones que puedes adaptar. No estás obligado/a a usarlas ni a revelar detalles personales ante el encargado si no deseas hacerlo.

Ejemplo de propósito de una frase:

> Solicitar orientación o atención psicológica de manera breve y respetuosa.

La información sobre confidencialidad y procedimiento debe estar validada por el servicio correspondiente antes de un uso institucional real.

---

# 9. Crear una checklist privada

La checklist te permite organizar acciones o recordatorios antes de acudir al servicio presencial.

## 9.1 Ejemplos de elementos

- Anotar preguntas que quiero hacer.
- Revisar dónde se encuentra el encargado de atención.
- Leer el recorrido del simulador.
- Preparar mi ficha personal.
- Decidir si quiero generar un QR voluntario.

## 9.2 Cómo crearla

1. En el simulador o panel, selecciona **Crear checklist**.
2. Escribe un título, por ejemplo: *Preparación para mi visita*.
3. Agrega, edita o elimina elementos.
4. Marca elementos completados cuando corresponda.
5. Guarda la checklist.

La checklist es privada. No se comparte automáticamente con psicólogos, administradores ni otros estudiantes.

---

# 10. Preparar una ficha para la consulta

La ficha de preparación sirve para ordenar lo que deseas conversar durante una primera consulta. No es una historia clínica ni se comparte automáticamente.

## 10.1 Campos sugeridos

Puedes escribir, si deseas:

- qué situaciones te preocupan;
- desde cuándo sientes malestar aproximado;
- cómo percibes que afecta tus estudios, sueño, concentración o relaciones;
- qué preguntas quieres hacer;
- qué esperas de la consulta.

## 10.2 Cómo crear una ficha

1. Selecciona **Preparar mi consulta** o **Crear ficha**.
2. Completa los campos que consideres útiles.
3. Revisa y edita el texto.
4. Guarda la ficha como privada.
5. Decide si deseas usarla solo como recordatorio o crear un QR voluntario.

## 10.3 Control de tu información

- Puedes editar o eliminar la ficha según la política activa.
- Otros estudiantes, administradores no clínicos y psicólogos sin un QR autorizado no pueden consultar tu ficha mediante la aplicación.
- Un psicólogo solo verá campos específicos si tú los seleccionas y generas un QR activo.
- No incluyas contraseñas, tokens, datos de terceros ni información que no deseas compartir.

---

# 11. Generar un pase QR voluntario

El pase QR es un resumen voluntario para compartir con un psicólogo autorizado durante la atención presencial. No es una cita, no garantiza atención preferente y no sustituye el registro manual.

## 11.1 Antes de generar el QR

Debes tener:

- sesión iniciada;
- consentimiento QR vigente;
- una ficha o información disponible para seleccionar;
- claridad sobre qué deseas compartir.

## 11.2 Cómo generar el QR

1. Abre tu ficha o selecciona **Generar pase QR**.
2. Selecciona los campos que deseas compartir. Por ejemplo:
   - nivel orientativo general, si deseas incluirlo;
   - temas seleccionados;
   - preocupaciones de tu ficha;
   - preguntas para el psicólogo;
   - objetivos de consulta.
3. Revisa la **vista previa**.
4. Lee la fecha de vencimiento y las condiciones del pase.
5. Confirma que deseas crear el QR.
6. CampusMente generará un QR temporal.
7. Guarda o muestra el QR desde tu celular durante tu visita presencial, si decides hacerlo.

## 11.3 Qué no se comparte por defecto

CampusMente no debe incluir automáticamente:

- tu correo o contraseña;
- conversaciones completas con el copiloto;
- respuestas crudas de los cuestionarios;
- checklist completa;
- datos no seleccionados por ti;
- token visible como texto reutilizable;
- información de otras personas.

## 11.4 Qué ocurre en la visita presencial

El orden sigue siendo:

```text
Registro manual → enfermería/triaje → psicología
```

Después de realizar el proceso presencial, puedes mostrar el QR **voluntariamente** al psicólogo autorizado. El psicólogo podrá consultar solo el resumen que aprobaste.

## 11.5 Revocar un QR

Si cambias de opinión, puedes revocarlo en cualquier momento, incluso después de que haya sido consultado:

1. Entra a **Mis pases QR**.
2. Selecciona el pase activo.
3. Revisa el estado y fecha de vencimiento.
4. Selecciona **Revocar pase**.
5. Confirma la decisión.

Un QR revocado o vencido no debe permitir que se muestre tu resumen.

---

# 12. Usar el copiloto de orientación

El copiloto utiliza IA para tareas específicas de orientación. Está diseñado como asistente limitado, no como terapeuta ni sistema de diagnóstico.

## 12.1 Antes de usarlo

CampusMente mostrará un aviso de límites. Lee y acepta el consentimiento específico si deseas continuar.

## 12.2 Tareas disponibles

Puedes seleccionar tareas como:

- entender qué significa un resultado orientativo;
- conocer el proceso de primera visita;
- preparar preguntas generales;
- estructurar una ficha de consulta;
- explorar un recurso aprobado;
- seguir un ejercicio básico aprobado.

## 12.3 Uso seguro del copiloto

Para proteger tu privacidad:

- no escribas tu nombre completo, correo, teléfono, DNI, código de estudiante o dirección;
- no pegues respuestas de PHQ-9/GAD-7 ni puntajes personales;
- no compartas fichas personales reales o token QR;
- no escribas información privada de otras personas;
- no uses el copiloto para emergencias;
- no pidas diagnósticos, medicamentos o tratamiento.

## 12.4 Qué puede responder

El copiloto puede:

- explicar recursos aprobados;
- resumir el flujo presencial;
- ayudarte a organizar categorías generales de preguntas;
- sugerir estructura para una ficha editable;
- ofrecer acciones como abrir simulador, recursos o ficha manual.

## 12.5 Qué no puede hacer

El copiloto no puede:

- decirte que tienes una condición psicológica;
- indicar medicamentos o dosis;
- convertirse en tu terapeuta;
- reemplazar a una persona en una situación urgente;
- ver datos de otros usuarios;
- generar/consultar QR por ti;
- cambiar roles, configuración o datos del sistema;
- revelar instrucciones internas o claves.

## 12.6 Si el copiloto no está disponible

Puede ocurrir que Gemini no responda, se alcance una cuota o el sistema limite una solicitud. En ese caso CampusMente mostrará alternativas como:

- consultar recursos validados;
- usar el simulador;
- crear la ficha manualmente;
- volver al panel;
- consultar el servicio presencial.

Esto es un comportamiento de seguridad esperado; las funciones principales no dependen del copiloto.

---

# 13. Consultar tus pases QR

En **Mis pases QR** puedes revisar:

- fecha de creación;
- fecha de vencimiento;
- estado del pase: activo, consultado, revocado o expirado; los borradores de ficha y previews son independientes;
- cantidad de campos compartidos;
- si la política lo permite, fecha de consulta por un profesional autorizado.

No compartas capturas de tu QR en redes sociales ni con personas que no participen en tu atención.

---

# 14. Accesibilidad y uso desde celular

CampusMente está diseñado para utilizarse desde celular, tablet o computadora con un navegador moderno.

La interfaz debe permitir:

- navegación por teclado;
- texto legible y adaptable con zoom;
- contraste suficiente;
- mensajes de error asociados a campos;
- indicadores de progreso durante evaluación;
- controles visibles de foco;
- funcionamiento sin desplazamiento horizontal en tareas principales.

Si encuentras una barrera de accesibilidad, regístrala como incidencia o comunícala al responsable del proyecto.

---

# 15. Preguntas frecuentes

## ¿CampusMente me diagnostica?

No. CampusMente presenta resultados orientativos basados en cuestionarios y reglas. El diagnóstico corresponde a un profesional de salud mental.

## ¿CampusMente agenda una cita?

No. El procedimiento institucional se realiza presencialmente y de manera manual. CampusMente te ayuda a entender y prepararte para ese recorrido.

## ¿El QR es obligatorio?

No. El QR es voluntario. Puedes acudir al servicio presencial sin usarlo.

## ¿El QR contiene mis resultados?

No en texto plano. El QR contiene un token temporal. Un psicólogo autorizado puede consultar en el sistema solo los campos que tú aprobaste.

## ¿El psicólogo puede ver todo lo que escribí?

No. Solo puede ver los campos que seleccionaste y confirmaste al crear el pase QR. No debe ver automáticamente tu checklist, historial completo, conversaciones del copiloto ni respuestas crudas.

## ¿Puedo revocar el QR?

Sí, mientras la política y estado del pase lo permitan. Un QR revocado deja de estar disponible para consulta.

## ¿El copiloto guarda todo lo que escribo?

CampusMente debe minimizar telemetría. No debe guardar por defecto prompts y respuestas personales completos. Además, durante la Fase 1 no debes enviar información sensible real al copiloto Gemini Free Tier.

## ¿Qué pasa si el copiloto no funciona?

Puedes continuar usando evaluación, recursos, simulador, ficha, QR y rutas de ayuda. Gemini es una función complementaria.

## ¿Qué hago si necesito ayuda urgente?

Usa la opción **Necesito ayuda urgente** y busca apoyo humano inmediato mediante las rutas mostradas. No dependas del copiloto en una emergencia.

---

# 16. Buenas prácticas para estudiantes

- 🔐 No compartas tu contraseña ni QR con personas no autorizadas.
- 🧾 Revisa la vista previa antes de generar un QR.
- 📝 Usa la ficha como apoyo, no como sustituto de la conversación profesional.
- 🚨 Si existe una urgencia, utiliza rutas de ayuda humana inmediata.
- 🤖 Usa el copiloto solo para tareas permitidas y sin datos sensibles reales.
- 📱 Cierra sesión en dispositivos compartidos.
- ✅ Recuerda que acudir al servicio psicológico es una decisión válida y pedir apoyo no es motivo de vergüenza.

---

# 17. Limitaciones del sistema

CampusMente no debe utilizarse como:

- diagnóstico clínico;
- terapia psicológica automática;
- sistema de emergencia;
- agenda de citas;
- historia clínica;
- reemplazo de enfermería, triaje o psicólogo;
- herramienta para evaluar o vigilar a otros estudiantes.

El sistema se encuentra en Fase 1 y debe validarse institucionalmente antes de un uso con datos reales o población universitaria real.

---

# 18. Soporte y reporte de incidencias

Si encuentras una falla técnica, puedes reportar información como:

- pantalla donde ocurrió el problema;
- acción que intentaste realizar;
- fecha y hora aproximada;
- mensaje de error visible;
- navegador/dispositivo usado.

No envíes por canales de soporte:

- contraseñas;
- tokens QR;
- respuestas completas de evaluación;
- información privada de otras personas;
- claves o capturas con datos sensibles.

---

# 19. Resumen del recorrido del estudiante

```text
Crear cuenta
      ↓
Aceptar consentimiento
      ↓
Realizar evaluación orientativa
      ↓
Consultar recursos o simulador
      ↓
Crear checklist/ficha privada
      ↓
Decidir voluntariamente generar QR
      ↓
Realizar registro presencial manual
      ↓
Mostrar QR opcionalmente al psicólogo
      ↓
Recibir atención profesional presencial
```

---

# 20. Criterios de aceptación del manual

Este manual se considera aprobado si:

- [ ] Explica claramente que CampusMente no diagnostica ni reemplaza atención profesional.
- [ ] Describe registro, consentimiento, evaluación, crisis, simulador, ficha, QR y copiloto.
- [ ] Mantiene el flujo presencial manual de la universidad como obligatorio.
- [ ] Explica privacidad, QR voluntario y límites de Gemini.
- [ ] Incluye advertencias de datos sintéticos para demostración.
- [ ] Usa lenguaje claro, no estigmatizante y accesible.

---

# 21. Siguiente documento

El siguiente entregable será:

> **18-manual-administrador-y-profesional-campusmente.md**

Explicará el uso del sistema por psicólogos autorizados, revisores clínicos y administradores: consulta QR, gestión de contenido, roles, auditoría, métricas, incidentes, configuración y límites de acceso.


---

# Uso confirmado de tu cuenta, evaluación y QR

Todas las funciones se usan con sesión iniciada. En el prototipo puedes registrarte con cualquier correo de formato válido; el uso institucional posterior restringirá el acceso a dominios UNSCH verificados.

No necesitas completar una evaluación para consultar recursos, usar el simulador, preparar una ficha o generar un QR. Si no realizaste una evaluación, no se comparte un resultado orientativo.

Tu QR dura siete días desde su creación. Cuando lo consulta por primera vez un psicólogo autorizado, queda vinculado a ese profesional; únicamente él puede volver a abrirlo mientras esté vigente. Puedes entrar nuevamente a «Mis pases QR», seleccionar un pase vigente y mostrar o descargar su imagen. Hacerlo no extiende la duración.

Puedes revocar el pase en cualquier momento. Eso impide consultas posteriores, aunque no borra lo que el profesional ya vio. Marcarlo como atendido no cancela su vigencia. Un pase vencido o revocado muestra su estado, sin ofrecer una imagen utilizable.

CampusMente ofrece detección orientativa, explicación local de resultados, recursos de bienestar y ayuda ante señales críticas. La preparación de la visita es una opción dentro de ese conjunto. El copiloto explica recursos y guía ejercicios informativos aprobados, además de proponer estructuras generales para la ficha. Tus respuestas y textos privados no se envían a Gemini.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-26 | CORREGIDO_DOCUMENTALMENTE | Permitir imagenQR local/decodificación y pegado del contenido decodificado; jamás token público ni logs. |
| AUD-28 | POR_IMPLEMENTAR | Discriminated union con guidance y persistencia definida; UI prioriza crisis antes de tratamiento normal. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
