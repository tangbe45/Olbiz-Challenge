# Olbiz Challenge

Olbiz is a small full-stack dashboard that ranks top clients by successful transaction amount over a selected period.

## A. Application overview

- **Frontend:** React 19 + Vite (TypeScript) single-page dashboard (`client/`).
- **Backend:** Node.js + Express (TypeScript) API (`server/`).
- **Public entry point:** Nginx serves the built frontend and reverse-proxies `/api` requests to the backend.
- **Orchestration:** Docker Compose runs the two application services on a private Docker network.
- **Data storage:** CSV files on the host (mounted read-only into the backend). The backend reads the compressed transaction file directly.
- **No PostgreSQL dependency for Olbiz.** Olbiz does not use a database. Do not connect it to or modify any existing PostgreSQL container (including `feezy-db`).

### Architecture

```text
Browser
  -> Nginx (public :8088)
      -> /         React dashboard (static files)
      -> /api/...  Express API (olbiz-server:5000, internal)
                     -> Read-only CSV data (/data mount)
```

## B. Prerequisites

- **Windows 10/11:** Docker Desktop (with Docker Compose v2) installed and running.
- **Linux (Ubuntu/Debian/Linux Mint):** Docker Engine + Docker Compose plugin installed and running.
- **Git** (optional): for cloning/updating the project.
- Docker must be running before you execute any deployment commands.

Verify Docker:

```bash
docker --version
docker compose version
```

## C. Initial setup

### 1. Obtain the project files

Clone the repository or copy the project folder to the target machine.

```bash
git clone https://github.com/tangbe45/Olbiz-Challenge.git
cd Olbiz-Challenge
```

> On Windows PowerShell, use the same commands; `cd` works as shown.

### 2. Confirm the source data files exist

These original files must be present before starting the app (they are mounted into the backend):

- `server/transactions.csv.gz`
- `server/Payers/gateway_payer.csv`

Windows PowerShell:

```powershell
Get-Item server/transactions.csv.gz, server/Payers/gateway_payer.csv
```

Linux shell:

```bash
ls -lh server/transactions.csv.gz server/Payers/gateway_payer.csv
```

Do not move, rename, extract, or modify these files.

### 3. Build the Docker images

Build both images using the **actual Dockerfile contexts** used by this project.

**Server image** (build context: `server/`):

```bash
docker build -t olbiz-server:local ./server
```

**Client image** (build context: repository root, because it includes `nginx/default.conf`):

```bash
docker build -f client/Dockerfile -t olbiz-client:local .
```

> Run these commands from the project root (`Olbiz-Challenge/`).

### 4. Validate the Compose configuration

```bash
docker compose config
```

This should render two services (`server`, `client`) and one network (`olbiz-network`).

### 5. Start the application

```bash
docker compose up -d
```

Check status:

```bash
docker compose ps
```

Both services should become `healthy`.

## D. Accessing Olbiz

- **Dashboard:** http://localhost:8088
- **Backend health (through Nginx):** http://localhost:8088/api/health
- **Nginx health:** http://localhost:8088/nginx-health

Port **8088** is the only published application port. The Express backend (`5000`) is internal to the Docker network and is not published to the host.

## E. Common operational commands

All commands below are Docker Compose v2 commands and should be run from the project root.

Start the stack:

```bash
docker compose up -d
```

View running containers:

```bash
docker compose ps
```

View logs (both services):

```bash
docker compose logs -f
```

View logs for one service:

```bash
docker compose logs -f server
docker compose logs -f client
```

Restart the application (recreate/restart services):

```bash
docker compose restart
```

Stop the application:

```bash
docker compose down
```

Validate Compose configuration:

```bash
docker compose config
```

Rebuild images after source changes:

```bash
# Backend only
docker build -t olbiz-server:local ./server

# Frontend only (run from project root)
docker build -f client/Dockerfile -t olbiz-client:local .
```

Recreate containers after rebuilding (rebuilding an image alone does **not** replace a running container):

```bash
docker compose up -d --force-recreate
```

To recreate only one service after its image was rebuilt:

```bash
docker compose up -d --force-recreate server
# or
docker compose up -d --force-recreate client
```

## F. Updating the application

- **Frontend changes** (`client/`, `nginx/default.conf`): rebuild `olbiz-client:local`, then recreate the `client` service.
- **Backend changes** (`server/`): rebuild `olbiz-server:local`, then recreate the `server` service.
- **Dockerfile / deployment config changes:** validate with `docker compose config`, rebuild the affected image(s), then recreate affected service(s).

Important: rebuilding an image does not automatically replace an already running container. Use `docker compose up -d --force-recreate` (or target the specific service).

Do not delete unrelated Docker resources.

## G. Data protection and backup

- The original data files remain on the host:
  - `server/transactions.csv.gz`
  - `server/Payers/gateway_payer.csv`
- They are mounted **read-only** into the backend container at `/data`.
- They are **not** baked into Docker images.
- The backend reads the compressed transaction file directly (no extraction).
- Back up by copying the original host files.

Windows PowerShell (example backup copy to a timestamped folder):

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dest = "backup-$stamp"
New-Item -ItemType Directory -Path $dest | Out-Null
Copy-Item server/transactions.csv.gz, server/Payers/gateway_payer.csv -Destination $dest
```

Linux shell:

```bash
stamp=$(date +"%Y%m%d-%H%M%S")
mkdir -p "backup-$stamp"
cp server/transactions.csv.gz "backup-$stamp/"
cp -r server/Payers "backup-$stamp/Payers"
```

For a consistent snapshot, stop the application before taking a coordinated backup:

```bash
docker compose down
# copy backup files
docker compose up -d
```

Never modify the source data files while the application is running unless you understand the implications. The application does **not** use a PostgreSQL database.

## H. Troubleshooting

### Docker is not running

- Symptom: Docker commands fail with daemon/connection errors.
- Fix: start Docker Desktop (Windows) or the Docker service (Linux), then retry.

Linux:

```bash
sudo systemctl status docker
```

### Port 8088 is already occupied

- Symptom: `docker compose up` fails with a port bind error.
- Diagnose:

Windows PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 8088 -State Listen
```

Linux:

```bash
ss -ltnp | grep :8088
```

- Fix: stop the conflicting process/service, or change the published port mapping in `docker-compose.yml` (the container side remains `8080`).

### A container fails its healthcheck

```bash
docker compose ps
docker compose logs server
docker compose logs client
```

Check that data files exist and are readable, and that images were built successfully.

### CSV data files are missing

- Symptom: API errors or startup/load failures.
- Confirm files exist:

```bash
ls -lh server/transactions.csv.gz server/Payers/gateway_payer.csv
```

(Use `Get-Item ...` on Windows PowerShell.) Restore the missing files before starting.

### API requests return errors

```bash
docker compose logs -f server
curl http://localhost:8088/api/health
```

Windows PowerShell alternative:

```powershell
Invoke-WebRequest http://localhost:8088/api/health -UseBasicParsing
```

### Frontend loads but API requests fail

- Check Nginx and backend logs:

```bash
docker compose logs -f client
docker compose logs -f server
```

- Confirm backend is healthy:

```bash
docker compose ps
```

- Test API through Nginx:

```bash
curl http://localhost:8088/api/health
```

### An updated image is not reflected in the running application

Rebuilding an image does not replace a running container. Recreate it:

```bash
docker compose up -d --force-recreate
```

## I. Important Docker safety warning

- **Do not** casually run `docker compose down -v`. The `-v` flag removes volumes.
- **Do not** use `docker system prune`, `docker volume prune`, or broad cleanup commands as routine troubleshooting.
- Olbiz must remain isolated from Feezy's PostgreSQL container, volumes, and networks.
- **Do not** remove or recreate `feezy-db` when managing Olbiz.
- Only manage Olbiz resources (`olbiz-server`, `olbiz-client`, `olbiz-network`, `olbiz-server:local`, `olbiz-client:local`) unless you intentionally intend otherwise.

## Project notes

- Compose file: `docker-compose.yml` (project name `olbiz`).
- Services: `server` (`olbiz-server:local`, internal port 5000), `client` (`olbiz-client:local`, published `8088:8080`).
- Health endpoints: `/api/health` (backend, via Nginx) and `/nginx-health` (Nginx).
- The application does not use a PostgreSQL database.
