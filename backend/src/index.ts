// Load environment variables FIRST before any other imports
// This ensures all env vars are available when modules are imported
import dotenv from 'dotenv';
import { resolve } from 'path';
import { existsSync } from 'fs';

// Load .env from backend root directory
// __dirname in tsx (dev) = src/, in compiled (prod) = dist/
// So we go up one level to get to backend root
const envPath = resolve(__dirname, '../.env');
const cwdEnvPath = resolve(process.cwd(), '.env');

// Try explicit path first, then fallback to cwd
if (existsSync(envPath)) {
  const result = dotenv.config({ path: envPath });
  if (result.error) {
    console.warn(`⚠️  Warning: Failed to load .env from ${envPath}:`, result.error.message);
  } else {
    console.log(`✅ Loaded .env from ${envPath}`);
  }
} else if (existsSync(cwdEnvPath)) {
  const result = dotenv.config({ path: cwdEnvPath });
  if (result.error) {
    console.warn(`⚠️  Warning: Failed to load .env from ${cwdEnvPath}:`, result.error.message);
  } else {
    console.log(`✅ Loaded .env from ${cwdEnvPath}`);
  }
} else {
  // Last resort: use default behavior (searches from cwd up to root)
  const result = dotenv.config();
  if (result.error) {
    console.warn('⚠️  Warning: Failed to load .env from default locations:', result.error.message);
  } else {
    console.log('✅ Loaded .env from default location');
  }
}

// Debug: Show which env vars are loaded (without exposing values)
const loadedEnvVars = Object.keys(process.env).filter(key => 
  key.includes('DATABASE') || key.includes('REDIS') || key.includes('JWT') || key.includes('ML_')
);
console.log('📋 Loaded environment variables:', loadedEnvVars.join(', '));

// Warn if DATABASE_URL is still not set (critical for Prisma)
if (!process.env.DATABASE_URL) {
  console.error('\n❌ ERROR: DATABASE_URL environment variable is not set!');
  console.error(`   Checked paths:`);
  console.error(`     - ${envPath}`);
  console.error(`     - ${cwdEnvPath}`);
  console.error(`   Current working directory: ${process.cwd()}`);
  console.error(`   __dirname: ${__dirname}`);
  console.error('\n   To fix this:');
  console.error('   1. Open backend/.env file');
  console.error('   2. Add or update DATABASE_URL with this format:');
  console.error('      DATABASE_URL=postgresql://user:password@localhost:5432/dbname');
  console.error('   3. Make sure there are NO spaces around the = sign');
  console.error('   4. Make sure there are NO quotes around the value');
  console.error('   5. Example: DATABASE_URL=postgresql://stockvision:stockvision123@localhost:5432/stockvision\n');
  
  // Don't exit here, let Prisma show the error for better debugging
}

// Now import everything else
import express from 'express';
import cors from 'cors';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import authRoutes from './routes/auth';
import stockRoutes from './routes/stock';
import userRoutes from './routes/user';
import { initializeRedis } from './config/redis';
import { initializeQueues } from './jobs/queues';
import { connectDatabase } from './config/database';


const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(rateLimiter);

// Health check with dependency status
app.get('/health', async (_req, res) => {
  const db = await import('./config/database').then(m => m.checkDatabase());
  const { isRedisAvailable } = await import('./config/redis');
  res.json({
    status: 'ok',
    db: db ? 'up' : 'down',
    redis: isRedisAvailable() ? 'up' : 'down',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stocks', stockRoutes);

// Error handler
app.use(errorHandler);

// Initialize services
async function startServer() {
  try {
    // Initialize Redis first (non-blocking, optional)
    await initializeRedis();
    
    // Initialize queues (depends on Redis, but won't fail if Redis is unavailable)
    await initializeQueues();
    
    // Connect to database (required) with retry so we don't crash immediately if DB is starting up
    await connectDatabase({ retries: 20, delayMs: 3000 });
    
    app.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`   API available at http://localhost:${PORT}`);
      logger.info(`   Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

