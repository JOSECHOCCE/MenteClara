# ADR-018 — Proveedor de Correo Electrónico para Demostración y Producción

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-11-04 |
| **Decisor** | Jose Yaranga |
| **Relacionado con** | CM-OPS-001, CM-FND-009, CM-IDN-007, DOC-08 §3, DOC-16 §9.3, RNF-SEC-01, RNF-PRI-04 |

---

## 1. Contexto

CampusMente requiere un mecanismo de mensajería asíncrona por correo electrónico exclusivamente para flujos de seguridad de cuenta:
1. Enlace de restablecimiento de contraseña de un solo uso con token criptográfico efímero (CM-IDN-007 / RF-AUTH-04).
2. Notificación informativa sobre cambios de seguridad o desactivación de cuenta (CM-IDN-012 / RF-AUTH-08).

El sistema prohíbe terminantemente el envío de información diagnóstica, resultados clínicos (PHQ-9/GAD-7), fichas de preparación o datos personales de salud por correo electrónico (RNF-PRI-04, Ley N° 29733 y Ley N° 30947).

Para la Fase 1 y la demostración académica, se debe definir un proveedor que garantice costo cero, alta disponibilidad, prevención de fugas a destinatarios reales no autorizados y trazabilidad estricta sin incurrir en compras ni suscripciones sin aprobación.

---

## 2. Decisión

Se adopta una **estrategia desacoplada de correo de dos niveles** mediante el adaptador de correo existente (`apps/api/src/identity/email`):

### Nivel 1 — Entorno de Desarrollo, Pruebas Automatizadas y Demostración Local (Fase 1 Obligatoria):
* **Proveedor**: **Adaptador en Memoria / Mailpit Capturado (`CapturedEmailAdapter`)**.
* **Comportamiento**:
  - Los correos no se transmiten a internet ni a servidores SMTP externos reales.
  - El token de restablecimiento generado se captura de forma estructurada en memoria y se expone de forma controlada en la respuesta de prueba o en logs sanitizados para permitir la verificación completa de los flujos E2E.
  - Costo: **\$0.00**. Riesgo de fuga externa: **Cero**. Dependencia de red externa: **Nula**.

### Nivel 2 — Demostración Remota o Piloto Institucional UNSCH (Futuro Autorizado):
* **Proveedor Seleccionado**: **Resend** (con respaldo SMTP en **Brevo / Sendinblue**).
* **Parámetros**:
  - Plan Gratuito: 3,000 correos al mes (100 correos diarios), suficiente para demostraciones y pruebas institucionales.
  - Integración: SDK nativo de TypeScript / Node.js o SMTP autenticado (`smtp.resend.com:587`).
  - Soporte de dominio institucional: Capacidad de autenticación SPF/DKIM para `unsch.edu.pe` o uso de remitente demo autorizado (`onboarding@resend.dev`).
* **Condición de Despliegue Externo**: La creación de cuenta pública y el aprovisionamiento de credenciales reales (`RESEND_API_KEY` o `SMTP_PASSWORD`) quedan bajo compuerta de bloqueo del despliegue externo. **No se crean cuentas comerciales ni se adquieren planes de pago sin autorización expresa de la universidad.**

---

## 3. Matriz de Alternativas Evaluadas

| Criterio | Adaptador Local Capturado / Mailpit | Resend | Brevo (Sendinblue) | AWS SES | Gmail SMTP Directo |
|---|---|---|---|---|---|
| **Costo Mensual** | **\$0.00** | **\$0.00** (hasta 3k/mes) | **\$0.00** (hasta 300/día) | Pay-as-you-go (~0.10/1k) | \$0.00 |
| **Riesgo de Fuga PII** | **Cero** (aislado en memoria/local) | Muy bajo (TLS forzado) | Muy bajo (TLS forzado) | Bajo | Alto (cuentas personales) |
| **Requiere Tarjeta / Compra** | **No** | **No** (plan gratuito básico) | **No** (plan gratuito) | Sí (requiere cuenta AWS activa) | No (pero requiere App Password) |
| **Compatibilidad Docker/CI** | **100% nativa y offline** | Requiere internet y API Key | Requiere internet y SMTP | Requiere internet y credenciales | Frágil (bloqueo Google anti-bot) |
| **Complejidad de Integración** | Implementada en monorepo | SDK moderno / SMTP simple | SMTP estándar | SDK AWS pesado | SMTP inseguro |
| **Veredicto** | **ACEPTADA (Local, CI y Demo)** | **SELECCIONADA (Candidato Nube)** | **RECHAZADA (Segunda opción)** | **RECHAZADA (Overhead AWS)** | **RECHAZADA (No empresarial)** |

---

## 4. Guardarraíles de Privacidad y Seguridad (MANDATORIOS)

1. **Minimización Estricta de Contenido**:
   - El cuerpo de los correos emitidos por CampusMente jamás incluirá:
     * Nombre completo o número de documento del estudiante.
     * Síntomas reportados, resultados de tamizajes o puntajes PHQ-9/GAD-7.
     * Respuestas del simulador o resúmenes clínicos de orientación.
   - Solo se envía un saludo genérico y el botón/enlace de restablecimiento:
     `https://<FRONTEND_URL>/auth/reset-password?token=<TOKEN_OPLAN>`
2. **Expiración y Un Solo Uso**:
   - El token de recuperación tiene una vigencia máxima de 15 minutos (900 segundos).
   - El uso del token invalida de inmediato cualquier sesión previa del usuario y consume la clave de recuperación.
3. **Aislamiento de Secretos**:
   - `SMTP_PASSWORD`, `SMTP_USER` y `RESEND_API_KEY` están excluidos de Git y solo se inyectan como variables de entorno seguras en el runtime.

---

## 5. Consecuencias y Validación

* **Positivas**:
  * Autonomía absoluta: La suite de pruebas de integración (`test/identity-password-reset.api.spec.ts`) pasa al 100% en local y CI sin depender de proveedores externos.
  * Trazabilidad lista: Si se activa despliegue remoto en el futuro, el cambio requiere únicamente ajustar variables en `.env` sin alterar el código del servicio de autenticación.
* **Límites Documentados**:
  * En entorno local o demo sin `SMTP_HOST` configurado, los correos son capturados por el adaptador local y visualizables por el desarrollador/evaluador.

