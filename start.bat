@echo off
echo ===================================================
echo 🚀 STARTING OYARECORD VOICE LEDGER MONOREPO
echo ===================================================

:: Start backend REST server
echo 🔌 Starting Express API Server on http://localhost:5000...
start cmd /k "cd backend && npm run dev"

:: Start Next.js client
echo 💻 Starting Next.js Web Dashboard on http://localhost:3000...
start cmd /k "cd apps/web && npm run dev"

:: Start Electron desktop wrapper
echo 🖥️ Starting Desktop App wrapper...
start cmd /k "cd apps/desktop && npm run start"

:: Start Expo mobile app
echo 📱 Starting Mobile App dev server...
start cmd /k "cd apps/mobile && npm run start"

echo ===================================================
echo ✓ System initialized. Keep these console windows open.
echo 👉 Open http://localhost:3000 in your browser to record voice!
echo ===================================================
