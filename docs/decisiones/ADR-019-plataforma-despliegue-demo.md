# ADR-019 — Plataforma de Despliegue y Topología de Hosting para Demostración y Producción

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-11-04 |
| **Decisor** | Jose Yaranga |
| **Relacionado con** | CM-OPS-001, CM-FND-010, CM-OPS-005, DOC-08 §3, DOC-16 §4, §11, RNF-COMP-04, RNF-COMP-05, RNF-SEC-01, RNF-DISP-01 |

---

## 1. Contexto

CampusMente v2 es una plataforma orientativa de salud mental universitaria estructurada como un monorepo pnpm con las siguientes dependencias técnicas críticas:
1. **Frontend (`apps/web`)**: Next.js 15+ con Server-Side Rendering (SSR), React 19, componentes de interfaz accesibles (`@campusmente/ui`) y consumo de APIs protegidas por cookies HTTP-Only seguras.
2. **Backend API (`apps/api`)**: NestJS con arquitectura hexagonal, validación estricta por whitelist Zod, limitación de payload a 100 KB anti-DoS, rate limiting por IP/sesión y guardas de seguridad/mantenimiento.
3. **Persistencia Vectorial y Relacional**: PostgreSQL 16+ con la extensión obligatoria **`pgvector`** (`vector(768)`) para búsqueda semántica de recursos psicoeducativos aprobados.
4. **Seguridad y Privacidad Estricta**: Conforme a la Ley N° 29733 (Protección de Datos Personales en Perú) y la Ley N° 30947 (Salud Mental), los datos de evaluaciones psicológicas no deben exponerse a redes públicas no cifradas, requiriendo HTTPS forzado y cookies con atributos `SameSite=Strict/Lax`, `HttpOnly` y `Secure`.

Se debe seleccionar una arquitectura de despliegue que garantice reproducibilidad absoluta, cero costo obligatorio en Fase 1, sin requerir compras de tarjetas de crédito sin autorización institucional, estableciendo límites claros entre el desarrollo del software y el despliegue externo.

---

## 2. Decisión

Se adopta una **estrategia de despliegue reproducible en dos niveles**:

### Nivel 1 — Topología Base de Fase 1 (Obligatoria y Autosuficiente):
* **Arquitectura**: **Contenedorización Docker multi-stage orquestada con Docker Compose**.
* **Infraestructura**: Ejecución en máquina local de desarrollo, estaciones de laboratorio o servidor institucional en las instalaciones de la UNSCH (On-Premise / Ubuntu Server).
* **Componentes Orquestados**:
  1. `web`: Contenedor Next.js empaquetado mediante build multi-stage optimizado (puerto 3000).
  2. `api`: Contenedor NestJS con migraciones ejecutadas automáticamente antes del servicio (puerto 3001).
  3. `postgres`: Imagen oficial `pgvector/pgvector:pg16` con persistencia en volumen Docker dedicado (puerto 5432).
* **Costo**: **\$0.00**.
* **Soberanía y Seguridad**: Los datos residen estrictamente en la infraestructura local o institucional, sin transferencias transfronterizas de datos de salud no autorizadas.

### Nivel 2 — Plataforma Candidata para Demostración Remota en la Nube (Futuro Autorizado):
* **Plataforma Seleccionada**: **Railway** (con alternativa secundaria en **Render**).
* **Justificación de Selección**:
  - Soporte nativo para PostgreSQL 16 con el plugin oficial `pgvector`.
  - Capacidad de hospedar tanto aplicaciones Node.js (NestJS API) como Next.js desde el mismo repositorio Git.
  - Gestión centralizada de variables de entorno seguras por ambiente (`local`, `test`, `demo`, `production`).
  - Posibilidad de vincular subdominios bajo un mismo dominio institucional (ej. `campusmente.unsch.edu.pe` para web y `api.campusmente.unsch.edu.pe` para el backend), lo que permite que las cookies de sesión y CSRF operen con `SameSite=Lax/Strict` sin sufrir bloqueos de cookies de terceros por parte de los navegadores modernos.
* **Condición de Bloqueo Externo**: El aprovisionamiento de cuentas pagadas en la nube y la adquisición de dominios quedan clasificados como un **bloqueo del despliegue externo (`DESTINO-AUTORIZADO`)**, garantizando que la ausencia de credenciales externas jamás bloquee el desarrollo, las pruebas ni la certificación académica del sistema.

---

## 3. Matriz Comparativa de Plataformas Evaluadas

| Criterio | Docker Compose (Local / VPS UNSCH) | Railway | Render | Vercel + Supabase | Fly.io |
|---|---|---|---|---|---|
| **Costo Base Fase 1** | **\$0.00** | Plan Trial / \$5 credit | Free tier limitado (sleep mode) | \$0.00 / Free tier | \$0.00 (recursos pequeños) |
| **Soporte pgvector** | **Nativo (`pgvector/pgvector:pg16`)** | Nativo (extensión lista) | Nativo en PostgreSQL | Nativo en Supabase | Requiere Dockerfile custom |
| **Monorepo Next + Nest** | **Nativo y unificado** | Excelente (múltiples servicios) | Bueno (múltiples servicios) | Fragmentado (Next en Vercel, Nest fuera) | Bueno |
| **Política de Cookies** | **Ideal (`localhost` o mismo FQDN)** | **Ideal (con subdominios)** | Requiere subdominios pagados | Complejo (`SameSite=None` si dominios difieren) | Bueno |
| **Independencia de Tarjeta** | **100% independiente** | Requiere tarjeta para límite | Requiere tarjeta para no-sleep | Requiere cuentas separadas | Requiere tarjeta de crédito |
| **Soberanía de Datos Ley 29733** | **Máxima (datos en sede UNSCH)** | Servidores US | Servidores US/EU | Servidores multi-cloud | Servidores distribuidos |
| **Veredicto** | **ACEPTADA (Base de Fase 1)** | **SELECCIONADA (Candidato Nube)** | **RECHAZADA (Sleep intermitente)** | **RECHAZADA (Dispersión de secretos)** | **RECHAZADA (Complejidad de red)** |

---

## 4. Requisitos de Configuración Externa (RNF-COMP-04, RNF-COMP-05)

El sistema operará exclusivamente mediante configuración por variables de entorno sin claves codificadas en duro:
* `DATABASE_URL`: Cadena de conexión PostgreSQL con esquema y credenciales.
* `PORT`: Puerto de escucha del backend (default `3001`).
* `WEB_ORIGIN`: Origen permitido para CORS y cookies (default `http://localhost:3000`).
* `JWT_SECRET`: Clave de firma simétrica HMAC-SHA256 de al menos 32 caracteres.
* `QR_ENCRYPTION_KEY`: Clave simétrica AES-256 de 32 bytes (64 caracteres hex).
* `COOKIE_SECURE`: Booleano (`false` en local, `true` en HTTPS remoto).
* `DEMO_DATA_ONLY`: Forzado en `true` para todo entorno de demostración académica.

---

## 5. Consecuencias y Validación

* **Positivas**:
  * Cumplimiento estricto del criterio de aceptación S1: la decisión queda formalizada y no se requieren gastos ni suscripciones para culminar la Fase 1.
  * Portabilidad total: El monorepo compila, corre y se prueba tanto en local como en CI/CD y en contenedores Docker estándar.
* **Límite Explícito**:
  * Un despliegue externo a internet abierto queda condicionado a la aprobación institucional y al aprovisionamiento del gate `DESTINO-AUTORIZADO`.

