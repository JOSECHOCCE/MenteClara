# MenteClara Cloudflare delivery
Branch feature/v2-b5-ui-pwa. Existing feature branch, separate local commits. Vitest, cf dry-run and HTTPS.
## Specs
S1. “rapido terminas y pusheas”. Finish the original “Configurar CI/CD y desplegar” and push to origin on the current branch without merging. Preserve “todo debe ser gratuitamente en capa gratuita”.
S2. “la minima cantidad de test”. Check root/login and same-origin gateway. No real student data.
## Tasks
T1 [S1] Inline, e5c33b6. Preserve the verified phase 5–7 Worker changes and retry settings.
T2 [S1,S2] Inline, e8dd478 plus route fix. Route the homepage to login, attach the domain and add gated delivery.
T3 [S1,S2] Inline, public HTTPS verified. Publish the web, verify HTTPS and push the current branch. Preserve unrelated files.
## Log
L1. “rapido terminas y pusheas”. Baseline 5961ce3. Private API already deployed. About 180 new lines expected for release wiring. Existing backend changes out of scope unless required to build. No automatic merge or forced DNS replacement.
L2. T1 committed the tested private worker, version cf9d6cb4-8081-4f59-96dc-c520558d26e9. T2 initial HTTPS 522. Repository actions enabled. Zero repository deployment secrets found. Added deployment after main CI only. Web config limits the domain to menteclara.world.
L3. Cloudflare 100117 on custom domain. Switched to fetch route menteclara.world/* without DNS changes. Live web 43d118a2-6c2a-4863-83bc-69e140fa21a1 verified / to /login, form and JS 200, CSRF cookie 200, anonymous me 401. Gateway checks passed 3/3. Initial branch push e8dd478 verified. GitHub Actions rejected the undeclared workerd install script. Explicitly enable that package and normalize release files. No merge or hosted account mutation.
