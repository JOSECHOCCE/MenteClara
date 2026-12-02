# F1 — Integración del login editorial aprobado

- Documento: `odd/tasks/f1-login-editorial.md`
- Engram: `odd/f1-login-editorial/tasks`
- Estado: IMPLEMENTADO_Y_VERIFICADO_LOCALMENTE; sin entrega Git, no cierra F1.
- Autorización: solo login web desktop; tsconfig.tsbuildinfo como salida de verificación.
- Diseño aprobado/actualizado: Stitch `projects/5690296688273625285/screens/89042f2a6a274016abcdff20c839f313`, GEMINI_3_8_FLASH.
- Ruta: delegada directa; explore por 4+ archivos, writer por multifichero, independiente por assessment unassessable/RDD off.
- TDD: no obligatorio en rediseño web; `odd/tasks/f1-identity-security.md` restringe ON a contratos/autorización/guards backend. Verificación funcional normal.
- Entrega: ask-on-risk, sin commits/push/PR autorizados. Forecast350–450 authored, resultado646 (271+375), unidad coherente login/pruebas; assets/salidas generadas excluidos. Resolver estrategia antes de entrega futura; sin reducción artificial por tamaño.

## Objetivo y restricciones

Sustituir únicamente presentación de `/login` por prototipo discreto: desktop32/68, formulario a la izquierda, foto editorial a la derecha, titular visual `Tu vida universitaria, conectada.`, título Acceso institucional y escudo transparente58×78. Conservar autenticación/cookies, estados/errores y redirects por rol.
Email/password, toggle, recuperación `/forgot-password`, registro `/register`. Google deshabilitado Próximamente, OAuth backend pendiente. El footer de emergencia se elimina del login por decisión visual; la salvaguarda ética no se implementa como elemento de esta pantalla. Assets locales, cero hotlinks transitorios. No backend/otras pantallas/móvil/global styles/dependencias/configuración. Preservar cambios del usuario y originales; `images.jpg` era escudo, nunca foto campus.

## Checklist

- [x] LOGIN-01 — Aprobar diseño y mapear contratos/instrucciones/runners (explore).
- [x] LOGIN-02 — Integrar presentación, assets y pruebas esenciales (writer).
- [x] LOGIN-03 — Verificar funcionalidad desktop, assets y límites (independiente).
- [x] LOGIN-04 — Integrar variante Stitch 89042 con layout 32/68 y sin footer de emergencia.

## Verificación de variante actual

Verificación independiente reportada: Vitest focalizado 10/10 (1 archivo), typecheck (`tsc --noEmit`) PASS y ESLint de página/pruebas PASS. Readback confirma formulario izquierdo `w-[32%] min-w-[390px]`, imagen derecha `sizes="68vw"`, frase exacta, Google disabled Próximamente, ausencia de `tel:113` en login y ambos assets locales existentes. Sin blockers ni commits. La verificación de navegador y suite completa documentada abajo corresponde a la versión anterior 50/50; no fue repetida para esta variante.

## Superficies

- `apps/web/src/app/login/page.tsx`
- `apps/web/src/app/login/login.spec.tsx`
- `apps/web/public/unsch-escudo.png`
- `apps/web/public/login-campus.jpg`
- `apps/web/tsconfig.tsbuildinfo` (generado autorizado)
  Parent mantiene este tracker. `.next` solo salida runtime verificación sin interferir servidor ajeno.

## Verificación observada

Writer e independiente ejecutaron y aprobaron:

- `pnpm --filter @campusmente/web exec vitest run src/app/login/login.spec.tsx`:10/10.
- `pnpm --filter @campusmente/web run typecheck`:PASS.
- `pnpm exec eslint apps/web/src/app/login/page.tsx apps/web/src/app/login/login.spec.tsx`:PASS.
- `pnpm --filter @campusmente/web exec vitest run`:53/53,9 archivos.
- `git diff --check -- apps/web/src/app/login/page.tsx apps/web/src/app/login/login.spec.tsx`:PASS.
  Parent readback scoped diff: presentación sustituida, lógica login preservada, Google disabled y assets locales. Assessment unassessable por untracked,RDD off; independiente realizado, sin review nativo iniciado.
  PNG público RGBA8,386×518,51361 transparentes, byte-equal al original raíz; SHA256ac02a336f2947c0d8001e1479bf8114816f5bd419b0e07b9466a6317edee80a0. Foto JPEG382×512, distinta del escudo, SHA25680003ae672d3ec1da9515e3e5699a1fcf37a7a8470b9e54c53a53e8cba5b79ec. HTML aprobado descargado solo a memoria SHA25634c9f1286330ff6abceb9589410f4f94a24144f0b3d2e16f3cd8afde8023c94d.
  Browser Chromium ejecutado contra Next propio puerto3100; `/login`HTTP200 en1440×1000 y1920×1080. Paneles720/720 y960/960, ambas imágenes cargadas, escudo58×78, sin overflow horizontal ni clipping footer. Google disabled, toggle text/password, foco visible2px en recuperación, links correctos. Servidor propio detenido y puerto libre. Sin imagen fallida/page errors.

## Límites y estado preservado

GET `/api/auth/me` devolvió500 por backend no disponible; no se enviaron credenciales. Autenticación real end-to-end NO probada;401/403/redirects cubiertos por pruebas focalizadas y lógica preservada. Google no funcional aún. Foto382×512 puede perder nitidez ampliada; sin afirmación pixel-perfect.
`.gitignore` usuario preservado, solo fuentes/public esperadas y salidas autorizadas, sin writes inesperados reportados. `images.jpg` raíz ausente en árbol actual (existía al inicio; no atribuir su ausencia al agente), PNG raíz intacto. Sin commits.

## Próximo paso

Usuario revisar `/login` en su servidor habitual. Si necesita probar sesión real, arrancar backend y validar con cuenta de prueba autorizada; no generar pantallas nuevas ni OAuth sin nueva autorización.
