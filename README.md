# LoomPulse — Textile Production Delay & Defect Tracking System

A full-stack MERN application (`MongoDB`, `Express`, `React + Vite`, `Node.js`) for tracking textile production orders, stage-by-stage progress, quality defects with image evidence, rule-based delay/risk detection, operational analytics, and CSV reporting.

## Features
- **Authentication & RBAC**: JWT + bcrypt authentication with `admin`, `manager`, `supervisor`, and `operator` roles enforced on both Express API middleware (`403 Forbidden`) and React routes.
- **Production Orders & Configurable Stages**: Create orders, auto-generate or customize multi-stage routes (`Fabric Preparation → Cutting → Stitching → Finishing → Quality Inspection → Packing → Dispatch`), and track stage completion.
- **Rule-Based Delay & Forecast Engine**: Flags `delayed`, `at_risk` (blocked stage, overdue stage, or throughput forecast exceeding due date), and `on_track` orders with human-readable risk reasons.
- **Defect & Quality Management**: Log defects by category, severity, and stage with validated JPEG/PNG/WebP evidence uploads (up to 5 MB), root cause, disposition, and corrective action.
- **Dashboard & CSV Reports**: KPI cards, Recharts visualizations (output trend, order status distribution, defects by category), activity feed, and filtered CSV exports.
- **Dockerized Local Portability**: Run the entire stack (MongoDB + Express API + React/Nginx) on any machine with one command.

---

## 1. Running Locally with Docker (Recommended for Another Machine)

Prerequisites: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose).

```bash
# 1. Build and start MongoDB, Express API, and React/Nginx frontend
docker compose up --build -d

# 2. Seed demo users and 12 sample textile orders
docker compose exec server npm run seed
```

- **Frontend**: http://localhost:5173
- **Backend Health Check**: http://localhost:5000/api/v1/health
- **Stop containers**: `docker compose down` (add `-v` to wipe database volumes)

---

## 2. Running Locally Without Docker

Prerequisites: Node.js 20+ and MongoDB Community Server (or a MongoDB Atlas connection string).

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment variables
# Edit server/.env (MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN)
# Edit client/.env (VITE_API_URL=http://localhost:5000/api/v1)

# 3. Seed demo data
npm run seed

# 4. Start backend and frontend in separate terminals
npm run dev:server
npm run dev:client
```

### Demo Accounts (created by `npm run seed`)
| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@textiletrack.demo` | `Admin@123` |
| Production Manager | `manager@textiletrack.demo` | `Manager@123` |
| Supervisor | `supervisor@textiletrack.demo` | `Supervisor@123` |
| Operator | `operator@textiletrack.demo` | `Operator@123` |

---

## 3. Connecting to MongoDB Atlas & External APIs

### MongoDB Atlas
1. Create a free M0 cluster at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` for Render, or specific IPs).
3. Copy the connection string and set `MONGODB_URI` in `server/.env` (or Render Environment Variables):
   `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/textile_tracker?retryWrites=true&w=majority`

### External APIs (Cloudinary, ML Prediction Service, ERP/Notifications)
- **Cloud Object Storage (e.g., Cloudinary / AWS S3)**: Render's free tier uses an ephemeral filesystem, so local files in `server/uploads/` reset on redeploy. Replace `uploadEvidence` in `server/src/middleware/upload.js` with `multer-storage-cloudinary` or `@aws-sdk/client-s3` and store the returned `secure_url` in `defect.evidence.url`.
- **Optional Python FastAPI ML Service**: Call the FastAPI endpoint from a new `server/src/services/mlService.js` using `fetch` or `axios` with `ML_SERVICE_URL` in `server/.env`, keeping the React client talking only to Express.

---

## 4. Deploying to Render (Backend) + Vercel (Frontend)

### Step A: Deploy Backend to Render
1. Push this repository to GitHub.
2. In Render, click **New → Blueprint** and select the repo (uses `render.yaml`), or create a **Web Service** with Root Directory `server`, Build Command `npm install`, Start Command `npm start`, Health Check Path `/api/v1/health`.
3. Set Environment Variables on Render:
   - `MONGODB_URI`: Your MongoDB Atlas URI
   - `JWT_SECRET`: Long random string
   - `CLIENT_ORIGIN`: Your Vercel frontend URL (e.g. `https://your-app.vercel.app`)
   - `NODE_ENV`: `production`
4. Run `npm run seed` once against your Atlas URI (from Render Shell or locally with `MONGODB_URI` set).

### Step B: Deploy Frontend to Vercel
1. In Vercel, import the same GitHub repository.
2. Set **Root Directory** to `client` (Framework Preset: `Vite`).
3. Add Environment Variables:
   - `VITE_API_URL`: `https://<your-render-service>.onrender.com/api/v1`
   - `VITE_UPLOADS_BASE_URL`: `https://<your-render-service>.onrender.com`
4. Deploy. `client/vercel.json` handles SPA routing rewrites automatically.

---

## 5. Running Tests

```bash
npm run test:server
```
