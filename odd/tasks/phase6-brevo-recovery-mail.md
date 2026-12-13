# Phase 6 · Recovery email with Brevo
Branch feature/v2-b5-ui-pwa · ask-on-risk · ~6 authored lines. Live local proof, tsc, cf dry-run.
## Specs
S1. “Fase 6: correo de recuperación con Brevo.” Same Brevo approach as AsistenciaQR-Cloudflare (HTTPS API, secrets only outside git, fetch_redirect_error).
S2. “el dominio entra el claoudare es un dominio principal llamdo menteclara” → APP_URL=https://menteclara.world (zone active in Cloudflare). “mi correo es yaranga910@gmail.com” → test recipient and provisional sender.
S3. “si apurate”: authorizes the test account; local Docker DB chosen, rolled-back transaction.
## Tasks
T1 (S1) inline, Risk none. apps/worker/cloudflare.config.ts: fetch_redirect_error + secrets BREVO_API_KEY, BREVO_FROM, APP_URL. Commit 7ef7564.
T2 (S2,S3) live proof: direct Brevo send 201 and received in Gmail inbox (user screenshot). Temporary spec (deleted): register + password-reset/request in rolled-back local transaction; real Brevo 201; link starts with https://menteclara.world/recuperar-contrasena/restablecer#token=.
## Log
L1. 2026-12-12 “REVISA EN ENGRAM COMO SE HIZO ESO … ASITENCIA QR CLOUDWARE”. L2. “la misma api key …?”. L3. “si apurate”.
Pending (Phase 7): authenticate menteclara.world in Brevo (SPF/DKIM) and switch BREVO_FROM from Gmail; set secrets in Cloudflare at deploy; rotate/decide key reuse.
