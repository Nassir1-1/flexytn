# FlexyTN - setup, run and test

## Architecture

| Service | Tech / protocol | Host URL | Storage |
|---|---|---|---|
| Frontend | React (`npm start`) | http://localhost:3001 | - |
| `auth` | Spring Boot, REST + JWT (HS256) | http://localhost:8080/auth | MongoDB `test` |
| `express` | Node/Express, REST (+ REST->gRPC gateway) | http://localhost:3000/movies | MongoDB `movies` |
| `watch` | Node, **gRPC** | localhost:50051 (called by `express`) | MongoDB `watch` |
| `course-service` | Java 17, **SOAP** (JAX-WS) | http://localhost:6002/movieExtra (`?wsdl`) | PostgreSQL (local container or Supabase) |
| `billing-service` | .NET 7, **SOAP** + REST (PayPal) | http://localhost:9090/BillingService.svc and /api/paypal (container port 5000) | MySQL (local container or external) |

One JWT secret (`ACCESS_TOKEN`) is shared: Auth signs with it; Movie, Watch, Course (`JWT_SECRET`) and Billing
(`PARTNER_SECRET`) verify with the same value. Compose wires all of them from the single `ACCESS_TOKEN` variable.

## 1. Configure

```bash
cp .env.example .env
# edit .env: set ACCESS_TOKEN (openssl rand -hex 32), DB_PASS, BILLING_DB_PASSWORD, MYSQL_ROOT_PASSWORD
# optional: PAYPAL_CLIENT_ID / PAYPAL_SECRET (payments only)
```

## 2. Build and start

```bash
docker compose config        # validates the file and the .env
docker compose build
docker compose up -d
docker compose ps            # every service should be "running" (databases "healthy")
docker compose logs -f course-service
```

Frontend:

```bash
cd frontend && npm install && npm start      # http://localhost:3001
```

## 3. Test

```bash
bash scripts/test-stack.sh                   # automated: WSDL, auth, SOAP authorization, REST, gRPC, billing
curl "http://localhost:6002/movieExtra?wsdl" # WSDL
```

Manual SOAP call (replace `<JWT>`):

```bash
curl -s -X POST http://localhost:6002/movieExtra -H 'Content-Type: text/xml' -H 'SOAPAction: ""' -d '<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:mov="http://course.university.com/">
  <soap:Body><mov:getSeriesByTitle><title>a</title><token><JWT></token></mov:getSeriesByTitle></soap:Body>
</soap:Envelope>'
```

gRPC test without Docker: `cd services/watch-service && npm install && npm test`.

## SOAP contract (real parameter names)

| Operation | Parameters (in order) | Access |
|---|---|---|
| `addSeries` | title, description, genre, releaseYear, token | ADMIN |
| `addSeason` | seriesId, seasonNumber, releaseYear, token | ADMIN |
| `addEpisode` | seasonId, episodeNumber, title, durationMinutes, videoUrl, token | ADMIN |
| `getSeriesByTitle` | title, token | any valid JWT -> list of {seriesId, title, description, genre, releaseYear} |
| `getSeasonsBySeries` | seriesId, token | any valid JWT -> list of {seasonId, seasonNumber, releaseYear} |
| `getEpisodesBySeason` | seasonId, token | any valid JWT -> list of {episodeId, episodeNumber, title, durationMinutes, videoUrl} |

## Databases

* `services/course-service/db/init.sql` (PostgreSQL) and `services/billing-service/BillingService/db/init.sql` (MySQL)
  run automatically on the first start of the local containers. They only use `CREATE TABLE IF NOT EXISTS`.
* Using Supabase for the course service: set `DB_URL`, `DB_USER`, `DB_PASS` in `.env`. The service expects integer
  primary keys named `id` in `series`, `season`, `episode`. Check with `\d series` before first use.
* Keeping a MongoDB that runs on your machine: set `MONGO_URL=mongodb://host.docker.internal:27017` in `.env`.

## Known security issue (not changed)

`POST /auth/register` accepts a `role` field, so anyone can register as ADMIN. The integration test uses this to get an
admin token. To fix it, force `user.setRole("USER")` in `UserService.register` and create admins directly in MongoDB.
Tokens issued by Auth have no expiry (no `setExpiration`), so "expired token" rejection can only trigger once Auth adds one.
