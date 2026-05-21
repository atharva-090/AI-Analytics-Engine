# DataLens SDK Test Application

Test app demonstrating the split SDK architecture:
- **Frontend** (`@datalens/react`) - React chat component
- **Backend** (`@datalens/server`) - Express handler that connects to your DB

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    YOUR ENVIRONMENT                          │
│                                                              │
│  Browser (React)          Your Server (Node.js)             │
│  ┌──────────────┐         ┌─────────────────────┐           │
│  │ DataLensChat │──HTTP──▶│ /api/datalens       │           │
│  │ Component    │         │ (Express + Handler) │           │
│  └──────────────┘         └─────────┬───────────┘           │
│                                     │                        │
│                                     ▼                        │
│                           ┌─────────────────────┐           │
│                           │  Your PostgreSQL    │           │
│                           │  (SQL executed here)│           │
│                           └─────────────────────┘           │
└─────────────────────────────────────────────────────────────┘
                                     │
                                     │ HTTPS (AI only)
                                     ▼
                        ┌──────────────────────────┐
                        │  n8n Backend (AI)        │
                        │  - Query Decomposition   │
                        │  - Text-to-SQL           │
                        │  - Layout Planning       │
                        │  (NO database access)    │
                        └──────────────────────────┘
```

## Quick Start

### 1. Set Up PostgreSQL Database

```bash
# Create database
psql -U postgres -c "CREATE DATABASE retail_analytics;"

# Run setup script
psql -U postgres -d retail_analytics -f database/retail_db_setup.sql
```

### 2. Configure Environment

```bash
copy .env.example .env
```

Edit `.env`:
```env
DATALENS_DB_HOST=localhost
DATALENS_DB_PORT=5432
DATALENS_DB_USER=postgres
DATALENS_DB_PASSWORD=YOUR_PASSWORD
DATALENS_DB_NAME=retail_analytics
N8N_WEBHOOK_URL=http://localhost:5678/webhook/3cb86f0a-4d25-4671-abb1-5e7aa208d71b
```

### 3. Make Sure n8n is Running

Your n8n workflow should be active at the webhook URL.

### 4. Install & Run

```bash
# Install all dependencies
npm install
cd ../datalens-react && npm install
cd ../datalens-server && npm install
cd ../test-app

# Run both frontend and backend
npm run dev
```

This starts:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

### 5. Test It!

Open http://localhost:5173 and try:
- "What are my total sales this month?"
- "Show me top 10 selling products"
- "Which branch has the highest revenue?"

## How It Works

1. User types a question in the chat
2. Frontend sends request to YOUR backend (`/api/datalens`)
3. Your backend:
   - Sends query to n8n for AI processing (Phase 1)
   - Receives SQL queries back
   - Executes SQL against YOUR database
   - Sends results to n8n for visualization (Phase 2)
   - Returns dashboard JSON to frontend
4. Frontend renders the visualizations

**Your database credentials NEVER leave your server!**
