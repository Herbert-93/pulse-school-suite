# Pulse School Suite

A comprehensive school management system with Admin, Teacher, Student, and Parent portals.

## Tech Stack
- **Frontend**: React + TypeScript + Vite + TailwindCSS
- **Backend**: Node.js + TypeScript + Express
- **Database**: Supabase (PostgreSQL)

## Project Structure
```
pulse-school-suite/
├── frontend/          # React app
├── backend/           # Node.js API
├── supabase/          # DB migrations & schema
└── README.md
```

## Quick Setup

### 1. Supabase Setup
1. Create a project at https://supabase.com
2. Run `supabase/schema.sql` in the SQL Editor
3. Copy your Project URL and anon key

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
# Fill in your Supabase credentials
npm install
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
# Fill in your Supabase credentials and backend URL
npm install
npm run dev
```

## Default Admin Account
After running the schema, the first admin must **sign up** via the Admin portal.
The system uses Supabase Auth + role-based access via a `profiles` table.

## Roles
- **admin** – Full access to everything
- **teacher** – Classes, students, grades, attendance
- **student** – Grades, timetable, library, exams
- **parent** – Child's progress, fees, communication

## Access Flow
1. Admin signs up → gets `admin` role automatically
2. Admin creates Teacher/Student/Parent accounts → they receive email invite
3. Users log in → redirected to role-specific dashboard
