# Evidencia CM-SEC-007: Sanitizar renderizado y aplicar encabezados web

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-SEC-007                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal                                                    |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RNF-SEC-07/CA-02 (Anti-XSS en texto), RNF-SEC-12/CA-01 (CSP estricto), RNF-SEC-12/CA-02 (Anti-framing DENY), RNF-SEC-01 (HSTS) |

---

## 1. Contexto y Objetivos

Para proteger a los estudiantes, personal clínico y administradores de la plataforma **CampusMente v2** frente a ataques de inyección de código cruzado (XSS), secuestro de clics (Clickjacking / framing malicioso), robo de sesión o exposición indebida de datos clínicos en memorias intermedias (caching):

1. **Sanitización y Escape de Renderizado (RNF-SEC-07/CA-02):**
   - El texto introducido por los usuarios no puede ejecutar scripts al visualizarse en ninguna vista de la plataforma.
   - Las etiquetas activas peligrosas (`<script>`, `<iframe>`, `<object>`, `<embed>`, `<style>`, `<form>`, `<input>`) son eliminadas o neutralizadas.
   - Los manejadores de eventos en línea (`onload=`, `onerror=`, `onclick=`) y los esquemas de protocolo de riesgo (`javascript:`, `vbscript:`, `data:text/html`) se neutralizan de forma determinista.
   - Todo enlace generado añade automáticamente la directiva `rel="noopener noreferrer"`.
2. **Encabezados de Seguridad Web Restrictivos (RNF-SEC-12/CA-01, CA-02):**
   - **Anti-framing:** `X-Frame-Options: DENY` y `frame-ancestors 'none'` en Content-Security-Policy (CSP) impiden que cualquier página o endpoint sea embebido en `<iframe>` no autorizados (mitigación de clickjacking).
   - **Política de Seguridad de Contenido (CSP):** `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, y directivas controladas para scripts, estilos e imágenes.
   - **MIME Sniffing y Referrer:** `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`.
   - **Protección de Transporte (HSTS):** `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` activo en producción (RNF-SEC-01).
   - **Anti-caché de Datos Clínicos y Sensibles:** `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0`, `Pragma: no-cache` y `Expires: 0` aplicados en toda la API para evitar retención de datos psicológicos o tokens en memorias temporales del navegador o proxies intermedios.

---

## 2. Componentes Implementados

### 2.1 Contratos Puros (`packages/contracts/src/index.ts`)

- **`buildSecurityHeaders()`**: Generador de cabeceras HTTP de seguridad con CSP restrictivo, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` y soporte para HSTS y `connect-src` parametrizado.
- **`buildSensitiveCacheHeaders()`**: Conjunto de cabeceras anti-caché estricto (`no-store, no-cache, must-revalidate, max-age=0`).
- **`escapeHtml()`**: Función utilitaria de escape de entidades HTML para inserciones textuales puras.
- **`sanitizeHtmlContent()`**: Parser y sanitizador determinista contra inyecciones XSS que elimina etiquetas ejecutables, desactiva manejadores de eventos y añade `rel="noopener noreferrer"` en enlaces.
- **`sanitizeMarkdownText()`**: Sanitizador de fragmentos HTML embebidos en contenido Markdown.

### 2.2 Paquete de Componentes UI (`packages/ui/src/index.tsx`)

- **`<SafeHtml html={content} />`**: Componente de renderizado HTML seguro que aplica `sanitizeHtmlContent()` en memo y neutraliza scripts y atributos maliciosos.
- **`<SafeMarkdown content={text} />`**: Componente de visualización de Markdown seguro con parseo de encabezados, listas, negritas y enlaces seguros, garantizando cero ejecución de scripts.

### 2.3 Backend NestJS (`apps/api/src/common/security/headers/`)

- **`SecurityHeadersMiddleware`**: Middleware global de NestJS registrado en `AppModule.configure()` que inyecta automáticamente las cabeceras de seguridad web y las políticas anti-caché en todas las rutas de la API.

### 2.4 Frontend Web (`apps/web/next.config.mjs`)

- Configuración centralizada de cabeceras HTTP en `next.config.mjs` garantizando que la aplicación Next.js sirva CSP restrictivo, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `poweredByHeader: false`.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos Puros (`packages/contracts/src/index.spec.ts`)

```
✓ Encabezados de Seguridad Web y Sanitización de Renderizado (CM-SEC-007 / RNF-SEC-07, RNF-SEC-12) (7 tests)
  ✓ debe generar encabezados de seguridad web por defecto con CSP restrictiva y anti-framing (RNF-SEC-12/CA-01, CA-02)
  ✓ debe incluir HSTS con max-age y preload cuando isProduction o enableHsts es true (RNF-SEC-01)
  ✓ debe permitir extender orígenes en connect-src para APIs y servicios externos permitidos
  ✓ debe generar encabezados anti-caché para datos sensibles y pantallas clínicas (RNF-SEC-07, RNF-PRI-01)
  ✓ debe escapar caracteres peligrosos en escapeHtml para neutralizar inyecciones de código
  ✓ debe neutralizar scripts, atributos de eventos y protocolos peligrosos en sanitizeHtmlContent (RNF-SEC-07/CA-02)
  ✓ debe sanitizar fragmentos HTML incrustados en texto Markdown preservando sintaxis legítima
```

### 3.2 Pruebas de Componentes UI (`packages/ui/src/index.spec.tsx`)

```
✓ @campusmente/ui — Sanitización de Renderizado Seguro (7 tests)
  ✓ SafeHtml > renderiza HTML seguro permitido correctamente
  ✓ SafeHtml > neutraliza etiquetas <script> y no las inyecta en el DOM (RNF-SEC-07/CA-02)
  ✓ SafeHtml > elimina manejadores de eventos maliciosos como onerror o onload
  ✓ SafeHtml > neutraliza enlaces con javascript: y fuerza rel='noopener noreferrer'
  ✓ SafeMarkdown > renderiza texto Markdown con formato seguro
  ✓ SafeMarkdown > neutraliza payloads HTML/XSS incrustados en Markdown
  ✓ SafeMarkdown > soporta enlaces legítimos en Markdown con seguridad rel='noopener noreferrer'
```

### 3.3 Pruebas de Backend NestJS (`apps/api`)

**Unitarias (`apps/api/src/common/security/headers/security-headers.middleware.spec.ts`):**
```
✓ SecurityHeadersMiddleware (CM-SEC-007 / RNF-SEC-12, RNF-SEC-07) (3 tests)
  ✓ debe aplicar encabezados web de seguridad obligatorios y llamar a next()
  ✓ debe inyectar HSTS cuando NODE_ENV es production
  ✓ no debe inyectar HSTS en entorno de desarrollo por defecto
```

**Integración HTTP Supertest (`apps/api/test/web-security-headers.api.spec.ts`):**
```
✓ Encabezados de Seguridad Web y Protección Anti-XSS en API HTTP (CM-SEC-007 / RNF-SEC-12, RNF-SEC-07) (4 tests)
  ✓ 1. Debe inyectar encabezados anti-framing X-Frame-Options: DENY y CSP frame-ancestors 'none' (RNF-SEC-12/CA-02)
  ✓ 2. Debe inyectar X-Content-Type-Options: nosniff y Referrer-Policy estricta (RNF-SEC-12/CA-01)
  ✓ 3. Debe inyectar encabezados anti-caché restrictivos para proteger datos sensibles de API (RNF-SEC-07, RNF-PRI-01)
  ✓ 4. Texto del usuario con payload XSS debe ser sanitizado y no ejecutar scripts al responderse (RNF-SEC-07/CA-02)
```

### 3.4 Pruebas de Configuración Web Next.js (`apps/web/src/security-headers.spec.ts`)

```
✓ Next.js Security Headers Configuration (CM-SEC-007 / RNF-SEC-12) (1 test)
  ✓ debe configurar cabeceras de seguridad web para todas las rutas (/:path*)
```

---

## 4. Métricas de Pruebas Acumuladas

| Métrica | Valor |
| --- | --- |
| **Pruebas previas** | **244** |
| **Pruebas nuevas (CM-SEC-007)** | **22** (7 contratos + 7 UI + 3 unitarias API + 4 integración API + 1 web) |
| **Total acumulado** | **266** |
| **Resultados** | **100% PASS** (254 passed, 12 skipped en DB local sin Docker activo, 0 fallos) |

---

## 5. Trazabilidad de Criterios

| Criterio | Requisito | Estado | Verificación |
| --- | --- | --- | --- |
| **RNF-SEC-07/CA-02** | El texto del usuario no puede ejecutar scripts al visualizarse | **CUMPLIDO** | `sanitizeHtmlContent`, `SafeHtml` y `SafeMarkdown` neutralizan etiquetas `<script>`, iframes, manejadores `onerror` y protocolos `javascript:`. |
| **RNF-SEC-12/CA-01** | La aplicación incluye una política de seguridad de contenido razonable para el entorno | **CUMPLIDO** | CSP configurada en NestJS y Next.js con directivas restrictivas (`default-src 'self'`, `object-src 'none'`). |
| **RNF-SEC-12/CA-02** | La interfaz no puede embeberse en iframes no autorizados | **CUMPLIDO** | `X-Frame-Options: DENY` y CSP `frame-ancestors 'none'` aplicados en todas las respuestas web y de API. |
| **RNF-SEC-01** | Transporte seguro / HSTS | **CUMPLIDO** | `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` activo en producción. |
