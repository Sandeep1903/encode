# Spend It Right

AI-powered influencer campaign planning and budget optimization platform powered by `multilingual-e5-small` embeddings, three specialized ML models (`trend.pkl`, `intel.pkl`, `audit.pkl`), and Google OR-Tools CP-SAT optimization.

## Project Structure

```text
encode/
├── .vscode/
│   └── settings.json                # Python interpreter & path config
├── public/                          # Static assets served by Vite
├── scripts/
│   ├── start_backend.ps1            # Frees port 8000 & launches FastAPI ML API
│   └── start_frontend.ps1           # Launches Vite React dev server
├── spend_it_right/                  # Backend ML runtime & API
│   ├── api.py                       # FastAPI inference & telemetry server
│   ├── requirements.txt             # Python dependencies
│   ├── RUNTIME_README.md            # Model runtime & freeze notes
│   ├── data/                        # Frozen corpus (SHA-256 verified)
│   ├── models/                      # trend.pkl, intel.pkl, audit.pkl
│   ├── outputs/
│   │   └── topic_refinement/        # topic_classifier.pkl & policy metadata
│   └── sir/                         # Core inference, modeling & solver package
├── src/                             # React + Vite + Tailwind frontend
│   ├── components/
│   │   ├── chat/                    # Grounded campaign report Q&A
│   │   └── layout/                  # App shell, sidebar, topbar, modals
│   ├── context/                     # App state + localStorage persistence
│   ├── data/                        # Workspace metadata & demo fixtures
│   ├── pages/                       # Overview, Campaign, History, Models, How It Works
│   ├── services/                    # Backend API client
│   ├── utils/                       # Formatting helpers
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .gitignore
├── .oxlintrc.json
├── index.html
├── package.json
├── pyrefly.toml
└── vite.config.js
```

## Quick Start

**Requirements:** **Python 3.14.4** (tested version) and **Node.js 18+**.  
The first backend run requires internet access to download the `intfloat/multilingual-e5-small` embedding model from Hugging Face.

### 1. Start the Backend (ML API)
```powershell
pip install -r spend_it_right/requirements.txt
python spend_it_right/api.py
```
*(Alternatively on Windows PowerShell: `.\scripts\start_backend.ps1`)*

- API Health: http://localhost:8000/api/health
- Interactive Docs: http://localhost:8000/docs

### 2. Start the Frontend (React + Vite)
```powershell
npm install
npm run dev
```
*(Alternatively on Windows PowerShell: `.\scripts\start_frontend.ps1`)*

> **Note:** Keep `.gitattributes` (`spend_it_right/data/* -text`) so Git on Windows never alters line endings in the frozen data files and triggers a SHA-256 hash mismatch.

## Inference Pipeline
1. **E5 Embeddings + Topic Classifier** (`topic_classifier.pkl`) maps the campaign brief to frozen content topics.
2. **Trend Scout** (`trend.pkl`) forecasts 4-week topic growth vs baseline across the historical corpus.
3. **Influencer Intel** (`intel.pkl`) predicts creator views per post with 80% conformal intervals.
4. **Campaign Auditor** (`audit.pkl`) scores jump, posting-gap, and E5 semantic-shift anomaly risks.
5. **Budget Planner** (`sir/planner.py`) solves constrained creator & post selection via OR-Tools CP-SAT (`≥ 4` creators, `≤ 35%` per-creator budget cap, `≤ 2` mega-creators, `1–3` posts).

## Checks
```powershell
npm run lint
npm run build
```
