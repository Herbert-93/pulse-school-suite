#!/usr/bin/env node
const fs = require('fs')
const path = require('path')

console.log('\n🚀 Pulse School Suite - Setup\n')
console.log('='.repeat(50))

// Check .env files
const backendEnv = path.join(__dirname, '../backend/.env')
const frontendEnv = path.join(__dirname, '../frontend/.env')

if (!fs.existsSync(backendEnv)) {
  fs.copyFileSync(path.join(__dirname, '../backend/.env.example'), backendEnv)
  console.log('✅ Created backend/.env — please fill in your Supabase credentials')
} else {
  console.log('✓  backend/.env already exists')
}

if (!fs.existsSync(frontendEnv)) {
  fs.copyFileSync(path.join(__dirname, '../frontend/.env.example'), frontendEnv)
  console.log('✅ Created frontend/.env — please fill in your Supabase credentials')
} else {
  console.log('✓  frontend/.env already exists')
}

console.log('\n📋 Next steps:')
console.log('  1. Go to https://supabase.com and create a project')
console.log('  2. Run supabase/schema.sql in the Supabase SQL Editor')
console.log('  3. Copy your Project URL, anon key, and service key')
console.log('  4. Fill in backend/.env with your Supabase credentials')
console.log('  5. Fill in frontend/.env with your Supabase URL and anon key')
console.log('  6. Run: npm run dev')
console.log('\n🌐 The app will be available at:')
console.log('   Frontend: http://localhost:5173')
console.log('   Backend:  http://localhost:5000')
console.log('\n👤 First time? Go to http://localhost:5173/admin-signup to create your admin account')
console.log('='.repeat(50))
