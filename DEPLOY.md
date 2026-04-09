# Deploying Pulse School Suite to Render

## Overview
You will deploy two services on Render:
- **Backend** → Render Web Service (Node.js)  
- **Frontend** → Render Static Site (React)

Both are free on Render's free tier.

---

## PART 1 — Push your code to GitHub

Render deploys from a GitHub repository. Do this first.

### 1.1 Create a GitHub account (if you don't have one)
Go to https://github.com and sign up.

### 1.2 Create a new repository
1. Click the **+** button → **New repository**
2. Name it `pulse-school-suite`
3. Set it to **Private**
4. Click **Create repository**
5. GitHub will show you commands — copy them

### 1.3 Push your project from your computer
Open a terminal in the `pulse-school-suite` folder and run:

```bash
git init
git add .
git commit -m "Initial commit - Pulse School Suite"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/pulse-school-suite.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your actual GitHub username.

---

## PART 2 — Deploy the Backend on Render

### 2.1 Create a Render account
Go to https://render.com and sign up with your GitHub account.

### 2.2 Create the Backend Web Service
1. In Render dashboard click **New +** → **Web Service**
2. Connect your GitHub account if prompted
3. Find and select your `pulse-school-suite` repository
4. Click **Connect**

### 2.3 Configure the Backend Service

Fill in these fields exactly:

| Field | Value |
|---|---|
| **Name** | `pulse-school-backend` |
| **Root Directory** | `backend` |
| **Runtime** | `Node` |
| **Build Command** | `npm install && npm run build` |
| **Start Command** | `npm start` |
| **Instance Type** | `Free` |

### 2.4 Add Backend Environment Variables
Scroll down to **Environment Variables** and add these one by one:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `5000` |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_ANON_KEY` | Your Supabase anon key |
| `SUPABASE_SERVICE_KEY` | Your Supabase service role key |
| `JWT_SECRET` | Any long random string e.g. `pulse2024xYzAbCdEfGhIjKlMnOpQrStUvWxYz` |
| `FRONTEND_URL` | Leave blank for now — fill in after frontend is deployed |

> **Where to find Supabase values:**  
> Supabase dashboard → Your project → Project Settings → API

### 2.5 Deploy the backend
Click **Create Web Service**. Render will build and deploy it.

Wait for the build to finish (2–3 minutes). When done you will see:
```
✅ Your service is live at: https://pulse-school-backend.onrender.com
```

**Copy this URL** — you need it for the frontend.

### 2.6 Test the backend is working
Open your browser and go to:
```
https://pulse-school-backend.onrender.com/health
```
You should see:
```json
{"status":"ok","timestamp":"2024-..."}
```

---

## PART 3 — Deploy the Frontend on Render

### 3.1 Create a Static Site
1. In Render dashboard click **New +** → **Static Site**
2. Select the same `pulse-school-suite` repository
3. Click **Connect**

### 3.2 Configure the Frontend Service

| Field | Value |
|---|---|
| **Name** | `pulse-school-frontend` |
| **Root Directory** | `frontend` |
| **Build Command** | `npm install && npm run build` |
| **Publish Directory** | `dist` |

### 3.3 Add Frontend Environment Variables

| Key | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `VITE_API_URL` | `https://pulse-school-backend.onrender.com/api` |

> Replace `pulse-school-backend` with the actual name Render gave your backend service.

### 3.4 Deploy the frontend
Click **Create Static Site**. Wait for the build (2–3 minutes).

When done you will see:
```
✅ Your site is live at: https://pulse-school-frontend.onrender.com
```

---

## PART 4 — Connect Frontend URL back to Backend

Now that both are live, tell the backend where the frontend is.

1. Go to Render dashboard → **pulse-school-backend** → **Environment**
2. Find `FRONTEND_URL`
3. Set its value to your frontend URL: `https://pulse-school-frontend.onrender.com`
4. Click **Save Changes**
5. The backend will automatically redeploy (takes 1–2 minutes)

---

## PART 5 — Update Supabase Auth Settings

Supabase needs to know your deployed frontend URL so password reset emails work.

1. Go to Supabase dashboard → Your project
2. Click **Authentication** → **URL Configuration**
3. Set **Site URL** to: `https://pulse-school-frontend.onrender.com`
4. Under **Redirect URLs** click **Add URL** and add: `https://pulse-school-frontend.onrender.com/*`
5. Click **Save**

---

## PART 6 — Test the live app

1. Open `https://pulse-school-frontend.onrender.com/admin-signup`
2. Create your admin account
3. Sign in and verify everything works

---

## Your live URLs (fill these in after deployment)

| Service | URL |
|---|---|
| Frontend | `https://pulse-school-frontend.onrender.com` |
| Backend API | `https://pulse-school-backend.onrender.com` |
| Health check | `https://pulse-school-backend.onrender.com/health` |

---

## Important notes about Render Free Tier

- **Free services spin down after 15 minutes of inactivity.** The first request after being idle takes 30–60 seconds to wake up. This is normal on the free plan.
- For a presentation, open the app a few minutes before you start so it is warm and fast.
- You can upgrade to a paid plan ($7/month) to avoid the spin-down.

---

## Troubleshooting

### Build fails on Render
- Check the build logs in Render dashboard — click the failing deployment to see full logs
- Most common cause: missing environment variable

### "Cannot connect to API" error in the frontend
- Check that `VITE_API_URL` is set correctly in the frontend environment variables
- Make sure it ends in `/api` e.g. `https://pulse-school-backend.onrender.com/api`

### CORS error in browser console
- Check that `FRONTEND_URL` in the backend environment matches your frontend URL exactly (no trailing slash)

### Login doesn't work
- Check that Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_KEY` are all correct in the backend
- Check that `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are correct in the frontend

### Page refreshes give a 404
- This is handled by the `_redirects` file and the `render.yaml` rewrite rule already included in the project

---

## Updating after changes

Whenever you make changes to your code and want to redeploy:

```bash
git add .
git commit -m "describe your changes"
git push
```

Render automatically detects the push and redeploys both services.
