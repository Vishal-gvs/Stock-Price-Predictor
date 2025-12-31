# StockVision AI

A complete end-to-end stock prediction platform with ML-powered forecasting.

## 🏗️ Architecture

- **Frontend**: React + TypeScript + Vite + TailwindCSS
- **Backend**: Node.js + Express + TypeScript + Prisma
- **ML Service**: Python + FastAPI + PyTorch
- **Database**: PostgreSQL
- **Cache/Queue**: Redis + BullMQ

## ✨ Features

- 🔐 JWT-based authentication with refresh tokens
- 📊 Real-time stock price data fetching
- 🤖 ML-powered stock price predictions using LSTM models
- 📈 Interactive stock charts with Recharts
- 📝 Prediction history tracking
- ⚡ Redis caching for performance
- 🔄 Background job processing with BullMQ
- 🐳 Docker-based development environment

## 🚀 Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 18+ (for local development)
- Python 3.10+ (for local development)

### Running with Docker

1. **Clone the repository**

2. **Set up environment files:**
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   cp ml-service/.env.example ml-service/.env
   ```

3. **Start all services:**
   ```bash
   docker-compose up --build
   ```

4. **Initialize the database:**
   ```bash
   docker-compose exec backend npx prisma migrate dev
   ```

5. **Access the application:**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3001
   - ML Service: http://localhost:8000
   - API Docs: http://localhost:8000/docs

### Local Development

See [SETUP.md](./SETUP.md) for detailed local development instructions.

## 📁 Project Structure

```
StockVision-AI/
├── backend/              # Node.js + Express API
│   ├── src/
│   │   ├── controllers/   # Route controllers
│   │   ├── services/      # Business logic
│   │   ├── routes/        # API routes
│   │   ├── middleware/    # Auth, error handling
│   │   ├── config/        # Database, Redis config
│   │   ├── jobs/          # BullMQ job queues
│   │   └── utils/         # Utilities
│   └── prisma/            # Database schema
├── frontend/              # React + Vite app
│   ├── src/
│   │   ├── pages/         # Page components
│   │   ├── components/    # Reusable components
│   │   ├── services/      # API clients
│   │   └── contexts/      # React contexts
├── ml-service/            # Python FastAPI ML service
│   └── app/
│       ├── models/        # ML models
│       └── services/      # Data & model services
└── docker-compose.yml     # Docker orchestration
```

## 🔐 Environment Variables

See `.env.example` files in each service directory for required variables.

## 🛠️ Tech Stack

### Frontend
- React 18
- TypeScript
- Vite
- TailwindCSS
- React Query
- Recharts
- Axios

### Backend
- Node.js
- Express
- TypeScript
- Prisma ORM
- PostgreSQL
- Redis
- BullMQ
- JWT Authentication

### ML Service
- Python 3.11
- FastAPI
- PyTorch
- yfinance
- pandas-ta
- scikit-learn

## 📝 License

MIT

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

