# PowerShell script to set up .env file for StockVision Backend

$envFile = ".env"
$envExample = ".env.example"

Write-Host "Setting up .env file for StockVision Backend..." -ForegroundColor Cyan

# Check if .env.example exists
if (Test-Path $envExample) {
    Write-Host "Found .env.example, copying to .env..." -ForegroundColor Yellow
    Copy-Item $envExample $envFile -Force
    Write-Host "✅ Created .env from .env.example" -ForegroundColor Green
} else {
    Write-Host "⚠️  .env.example not found, creating .env with default values..." -ForegroundColor Yellow
    
    $defaultEnv = @"
# Database
DATABASE_URL=postgresql://stockvision:stockvision123@localhost:5432/stockvision

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# ML Service
ML_SERVICE_URL=http://localhost:8000

# Server
NODE_ENV=development
PORT=3001

# CORS
CORS_ORIGIN=http://localhost:5173
"@
    
    Set-Content -Path $envFile -Value $defaultEnv
    Write-Host "✅ Created .env with default values" -ForegroundColor Green
}

Write-Host "`n📝 Please review and update the DATABASE_URL in .env if needed" -ForegroundColor Cyan
Write-Host "   Current DATABASE_URL format: postgresql://user:password@host:port/database" -ForegroundColor Gray

