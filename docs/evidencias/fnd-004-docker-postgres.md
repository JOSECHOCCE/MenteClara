# Evidencia de PostgreSQL y pgvector en Docker — CM-FND-004

Fecha y hora: 2026-10-05T16:02:00-05:00
Tarea: `CM-FND-004` — Levantar PostgreSQL y pgvector en Docker
Estado: **VERIFICADO**

---

## 1. Configuración de Contenedores y Aislamiento

Se definió y configuró la infraestructura de base de datos relacional y vectorial mediante Docker Compose:

- **Archivo Compose:** `docker-compose.yml`
- **Imagen base:** `pgvector/pgvector:pg16` (PostgreSQL 16 con extensión oficial pgvector preinstalada)
- **Nombre de contenedor:** `campusmente_postgres`
- **Volumen de datos demo:** `campusmente_demo_pgdata` (aislado de cualquier carpeta personal o base del sistema)
- **Script de inicialización:** `docker/init-db.sh` montado en `/docker-entrypoint-initdb.d/init-db.sh:ro`
- **Bases de datos creadas:**
  - `campusmente_db`: Base de datos de desarrollo y demostración.
  - `campusmente_test`: Base de datos aislada para pruebas de integración y API.
- **Extensiones configuradas en ambas bases:**
  - `vector` (pgvector v0.8.7 para embeddings y soporte RAG)
  - `uuid-ossp` (v1.1 para generación de identificadores únicos)
- **Healthcheck nativo:** `pg_isready -U campusmente_dev -d campusmente_db` cada 5s.

---

## 2. Coexistencia con PostgreSQL Local y Configuración Externa

Durante el reconocimiento del entorno se detectó que el host Windows tiene en ejecución el servicio `postgresql-x64-18` escuchando en el puerto estándar `5432`.

Para cumplir estrictamente con los requisitos no funcionales:
- **RNF-MOD-08/CA-01:** Ejecución mediante variables de entorno y configuración externa sin alterar código.
- **RNF-COMP-04/CA-01:** Despliegue repetible y reproducible en contenedores.

Se configuró el mapeo dinámico en `docker-compose.yml`:
```yaml
ports:
  - "${POSTGRES_PORT:-5433}:5432"
```
Y se documentó en `.env.example`:
```ini
POSTGRES_PORT=5433
DATABASE_URL=postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_db?schema=public
DATABASE_TEST_URL=postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_test?schema=public
```
Esto garantiza cero colisión con la instancia local de PostgreSQL del desarrollador y preserva la integridad del sistema.

---

## 3. Pruebas y Comprobaciones Ejecutadas

### 3.1 Arranque Limpio y Estado del Contenedor
Comando:
```powershell
docker compose up -d postgres
docker ps
```
Salida observada:
```
CONTAINER ID   IMAGE                    COMMAND                  STATUS                   PORTS                                         NAMES
da0251e126b2   pgvector/pgvector:pg16   "docker-entrypoint.s…"   Up 7 seconds (healthy)   0.0.0.0:5433->5432/tcp, [::]:5433->5432/tcp   campusmente_postgres
```
- Código de salida: `0`
- Estado: `healthy`

### 3.2 Verificación de pg_isready
Comando:
```powershell
docker exec campusmente_postgres pg_isready -U campusmente_dev -d campusmente_db
```
Salida observada:
```
/var/run/postgresql:5432 - accepting connections
```
- Código de salida: `0`

### 3.3 Verificación de Extensiones pgvector y uuid-ossp
Comando en `campusmente_db`:
```powershell
docker exec campusmente_postgres psql -U campusmente_dev -d campusmente_db -c "SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector', 'uuid-ossp');"
```
Salida observada:
```
  extname  | extversion 
-----------+------------
 uuid-ossp | 1.1
 vector    | 0.8.7
(2 rows)
```
- Código de salida: `0`

Comando en `campusmente_test`:
```powershell
docker exec campusmente_postgres psql -U campusmente_dev -d campusmente_test -c "SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector', 'uuid-ossp');"
```
Salida observada:
```
  extname  | extversion 
-----------+------------
 uuid-ossp | 1.1
 vector    | 0.8.7
(2 rows)
```
- Código de salida: `0`

### 3.4 Conexión TCP desde el Host al Puerto Mapeado (5433)
Comando:
```powershell
node -e "const net = require('net'); const client = net.createConnection({ host: 'localhost', port: 5433 }, () => { console.log('TCP connection to localhost:5433 succeeded'); client.end(); process.exit(0); }); client.on('error', (err) => { console.error('Connection failed:', err); process.exit(1); });"
```
Salida observada:
```
TCP connection to localhost:5433 succeeded
```
- Código de salida: `0`

### 3.5 Pruebas Negativas y Manejo de Errores
1. **Intento de conexión con rol no autorizado:**
   Comando:
   ```powershell
   docker exec campusmente_postgres psql -U invalid_user -d campusmente_db -c "SELECT 1;"
   ```
   Salida observada:
   ```
   psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: FATAL:  role "invalid_user" does not exist
   ```
   - Código de salida: `1` (rechazo controlado)

2. **Intento de conexión a puerto no enlazado (5434):**
   Comando:
   ```powershell
   node -e "const net = require('net'); const client = net.createConnection({ host: 'localhost', port: 5434 }, () => { process.exit(0); }); client.on('error', (err) => { console.log('Expected error:', err.code); process.exit(1); });"
   ```
   Salida observada:
   ```
   Expected error: ECONNREFUSED
   ```
   - Código de salida: `1` (puerto cerrado, aislamiento de red efectivo)

### 3.6 Ciclo de Vida y Repetibilidad (down -> up)
Se ejecutó `docker compose down` seguido de `docker compose up -d postgres`. El contenedor se destruyó y volvió a levantar en estado `healthy` conservando la integridad de las bases creadas en el volumen demostrativo.

---

## 4. Trazabilidad de Requisitos

| ID Criterio | Requisito | Estado | Evidencia |
|---|---|---|---|
| **RNF-MOD-08/CA-01** | Ejecución por variables de entorno y configuración externa | **CUMPLIDO** | `POSTGRES_PORT=5433` y `DATABASE_URL` configurables vía `.env` sin tocar código |
| **RNF-COMP-04/CA-01** | Despliegue repetible usando contenedores | **CUMPLIDO** | `docker-compose.yml` funcional, reproducible y verificado en Windows con WSL2 |
