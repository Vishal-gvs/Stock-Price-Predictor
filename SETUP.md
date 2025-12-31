# StockVision AI - Setup Guide

## Prerequisites

- Docker & Docker Compose installed
- Node.js 18+ (for local development)
- Python 3.10+ (for local development)

## Quick Start with Docker

1. **Clone the repository** (if not already done)

2. **Set up environment variables:**

   ```bash
   # Backend
   cp backend/.env.example backend/.env
   # Edit backend/.env with your settings if needed
   
   # Frontend
   cp frontend/.env.example frontend/.env
   # Edit frontend/.env if needed
   
   # ML Service
   cp ml-service/.env.example ml-service/.env
   # Edit ml-service/.env if needed
   ```

3. **Start all services:**

   ```bash
   docker-compose up --build
   ```

   This will:
   - Start PostgreSQL database
   - Start Redis
   - Start Backend API (Node.js)
   - Start ML Service (Python FastAPI)
   - Start Frontend (React)

4. **Initialize the database:**

   In a new terminal, run:

   ```bash
   docker-compose exec backend npx prisma migrate dev
   ```

5. **Access the application:**

   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3001
   - ML Service API Docs: http://localhost:8000/docs
   - Backend Health: http://localhost:3001/health

## Local Development Setup

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your database and Redis URLs

# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev

# Start development server
npm run dev
```

### ML Service

```bash
cd ml-service
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Start FastAPI server
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
# Edit .env with your API URL

# Start development server
npm run dev
```

## Database Migrations

When you make changes to the Prisma schema:

```bash
# Generate migration
docker-compose exec backend npx prisma migrate dev --name your_migration_name

# Or locally
cd backend
npx prisma migrate dev --name your_migration_name
```

## Troubleshooting

### Port Already in Use

If you get port conflicts, edit `docker-compose.yml` to change the port mappings.

### Database Connection Issues

Make sure PostgreSQL is running and the connection string in `backend/.env` is correct.

### Redis Connection Issues

Ensure Redis is running and the URL in `backend/.env` matches.

### ML Service Model Training

The first prediction for a ticker will trigger model training, which may take a few minutes. Subsequent predictions will be faster as the model is cached.

## Environment Variables

### Backend (.env)

- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `JWT_SECRET`: Secret for access tokens
- `JWT_REFRESH_SECRET`: Secret for refresh tokens
- `ML_SERVICE_URL`: URL of the ML service
- `PORT`: Backend server port (default: 3001)
- `CORS_ORIGIN`: Frontend URL for CORS

### Frontend (.env)

- `VITE_API_URL`: Backend API URL (default: http://localhost:3001)

### ML Service (.env)

- `MODEL_PATH`: Path to save models (default: ./models)
- `TRAIN_EPOCHS`: Default training epochs (default: 50)
- `BATCH_SIZE`: Training batch size (default: 32)
- `SEQUENCE_LENGTH`: LSTM sequence length (default: 60)
- `LEARNING_RATE`: Model learning rate (default: 0.001)

## Production Deployment

For production:

1. Update all `.env` files with production values
2. Use strong JWT secrets
3. Set `NODE_ENV=production`
4. Build frontend: `cd frontend && npm run build`
5. Use a production-ready web server (nginx) for frontend
6. Set up proper SSL/TLS certificates
7. Configure database backups
8. Set up monitoring and logging

