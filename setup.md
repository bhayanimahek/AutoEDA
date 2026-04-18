# AutoEDA Setup (Windows Only, Clean)

Use this for a clean setup on Windows PowerShell.

## 1) Prerequisites

- Python 3.11+ (`python --version`)
- Node.js 20+ (`node --version`)
- npm (`npm --version`)

## 2) Go to project folder

```powershell
cd autoeda
```

## 3) Clean old setup (optional but recommended)

```powershell
if (Test-Path .venv) { Remove-Item .venv -Recurse -Force }
if (Test-Path frontend\node_modules) { Remove-Item frontend\node_modules -Recurse -Force }
if (Test-Path frontend\package-lock.json) { Remove-Item frontend\package-lock.json -Force }
```

## 4) Create and activate venv

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
```

If activation is blocked:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.venv\Scripts\Activate.ps1
```

## 5) Install backend dependencies

```powershell
pip install -r requirements.txt
```

Optional for PDF export:

```powershell
pip install reportlab
```

## 6) Install frontend dependencies

```powershell
cd frontend
npm install
cd ..
```

## 7) Run app (open 2 terminals)

Terminal 1 (backend):

```powershell
cd autoeda
.venv\Scripts\Activate.ps1
cd backend
uvicorn main:app --reload --port 8000
```

Terminal 2 (frontend):

```powershell
cd autoeda\frontend
npm run dev
```

## 8) Open in browser

- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- API docs: http://localhost:8000/docs

## 9) Optional AI key

Create `backend\.env`:

```env
ANTHROPIC_API_KEY=your_key_here
```
