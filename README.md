# FamilyRoots

A collaborative family tree management platform built with **React + TypeScript + Vite + Tailwind CSS + React Flow + ELK.js** and a **Python FastAPI + SQLAlchemy** backend.

## Quick Start (Frontend — Mock Mode)

```powershell
npm install
npm run dev
```
Open **http://localhost:5173** and sign in with the demo account:
- **Email:** `elena.whitaker@example.com`
- **Password:** `password123` (or click **Fill** on the login page)

## Running with the Live FastAPI Backend

1. **Start the FastAPI backend** (defaults to local SQLite; configure PostgreSQL in `backend/.env`):
```powershell
backend\.venv\Scripts\uvicorn app.main:app --app-dir backend --reload --port 8000
```
API docs are available at **http://localhost:8000/docs**. See [backend/API_CONTRACT.md](backend/API_CONTRACT.md) for the full endpoint reference.

2. **Switch the frontend to live API mode** by updating `.env`:
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=false
```

3. **Start the frontend:**
```powershell
npm run dev
```
(If you previously logged in using mock mode, sign out once and sign back in to receive a real JWT token.)


## Running locally using Ngrok
1. **Starting the Frontend and backend using this two commands**
```powershell
ngrok start frontend --config="C:\ngrok-configs\frontend.yml"
ngrok start backend --config="C:\ngrok-configs\backend.yml" 
```