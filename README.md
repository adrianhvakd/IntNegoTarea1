# DataShield AI — Inspector de Pureza y Antienvenenamiento de Datos

Aplicación web forense para auditar datasets tabulares (`.csv`, `.xlsx`, `.json`) antes de entrenar modelos de Machine Learning o Inteligencia Artificial, detectando corrupción estructural, valores extremos, envenenamiento multivariado (*Data Poisoning / Label Flipping*) e inyecciones de texto (*Prompt Injection*).

---

## Arquitectura del Sistema

- **Backend (`/backend`):** Python 3 + FastAPI + Uvicorn + Pandas + NumPy + Scikit-Learn (`IsolationForest`, `PCA`) + OpenPyXL.
  - **Capa 1 · Integridad Estructural:** duplicados exactos, valores nulos (`NaN`, `NULL`, vacíos) y contaminación de texto en columnas numéricas.
  - **Capa 2 · Envenenamiento Estadístico y ML:** cercos univariados IQR / Z-Score modificado + `IsolationForest` multivariado con proyección **PCA 2D y 3D**.
  - **Capa 3 · Coherencia Lógica y Semántica:** espacios fantasma, inconsistencias de capitalización, varianza cero, desbalanceo severo de clases y escáner de *Prompt Injection* / caracteres ocultos.
  - **Capa 4 · Cuarentena y Purificación:** aislamiento de filas nocivas, normalización de texto y descarga inmediata en `.csv` (`GET /api/download-clean`).
- **Frontend (`/frontend`):** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `shadcn/ui` + Three.js (`DataSpace3D`) + Plotly.js + Motion.

---

## Requisitos Previos

1. **Git** — [git-scm.com](https://git-scm.com/downloads)
2. **Python 3.11 – 3.13** — [python.org](https://www.python.org/downloads/) *(En Windows, marcar **"Add python.exe to PATH"** en el instalador).*
3. **Node.js LTS (v20 o v22+)** — [nodejs.org](https://nodejs.org/)
4. **pnpm** (instalar globalmente tras Node.js):
   ```powershell
   npm install -g pnpm
   ```

---

## Ejecución en Windows (tras `git clone`)

```powershell
git clone https://github.com/adrianhvakd/IntNegoTarea1.git
cd IntNegoTarea1
```

### Opción A — Inicio Automático con 1 Comando (`start.bat`)
Haz doble clic en **`start.bat`** (o ejecútalo desde PowerShell / CMD):
```bat
.\start.bat
```
El script verifica `python` y `pnpm`, crea `backend\.venv` e instala dependencias si aún no existen, instala `frontend\node_modules` la primera vez y abre dos ventanas independientes para Backend (`:8000`) y Frontend (`:5173`).

### Opción B — Inicio Manual (2 terminales PowerShell)

**Terminal 1 (Backend):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```

**Terminal 2 (Frontend):**
```powershell
cd frontend
pnpm install
pnpm dev --host 0.0.0.0 --port 5173
```

---

## Ejecución en Linux / macOS

```bash
git clone https://github.com/adrianhvakd/IntNegoTarea1.git
cd IntNegoTarea1

# Primera vez (crear entorno e instalar dependencias):
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
pnpm --dir frontend install

# Levantar Backend + Frontend simultáneamente:
./start.sh
```

---

## URLs de Acceso y Endpoints

- **Interfaz Web (Frontend):** http://localhost:5173
- **API Backend:** http://localhost:8000
- **Documentación Swagger:** http://localhost:8000/docs
- **Endpoints principales:**
  - `GET /api/health`
  - `POST /api/audit` (subida de `.csv`, `.xlsx`, `.json`)
  - `GET /api/demo/{healthy|corrupt|poisoned}`
  - `GET /api/download-clean`

---

Consulta también la guía visual detallada en [`GUIA_EJECUCION_DATASHIELD_AI.pdf`](./GUIA_EJECUCION_DATASHIELD_AI.pdf).
