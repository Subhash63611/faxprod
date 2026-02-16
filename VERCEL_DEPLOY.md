# Deploy Fax Automation to Vercel

## 1. Push your code to Git

If you haven’t already, create a repo and push your project:

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

## 2. Import the project in Vercel

1. Go to [vercel.com](https://vercel.com) and sign in (GitHub/GitLab/Bitbucket).
2. Click **Add New…** → **Project**.
3. Import the Git repository that contains Fax Automation.
4. Leave **Framework Preset** as **Next.js** and **Root Directory** as `.`.
5. Click **Deploy** (you can add env vars in the next step if the first deploy fails).

## 3. Set environment variables

In the Vercel project: **Settings** → **Environment Variables**. Add the following for **Production** (and optionally Preview/Development).

### Required for the app

| Name | Description | Example |
|------|-------------|--------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase API key | From Firebase Console |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase auth domain | `your-app.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase project ID | From Firebase Console |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID | From Firebase Console |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase app ID | From Firebase Console |

### RingCentral (both accounts)

**LHC**

- `RINGCENTRAL_LHC_CLIENT_ID`
- `RINGCENTRAL_LHC_CLIENT_SECRET`
- `RINGCENTRAL_LHC_SERVER` = `https://platform.ringcentral.com`
- `RINGCENTRAL_LHC_JWT_TOKEN`

**Beth Israel**

- `RINGCENTRAL_BI_CLIENT_ID`
- `RINGCENTRAL_BI_CLIENT_SECRET`
- `RINGCENTRAL_BI_SERVER` = `https://platform.ringcentral.com`
- `RINGCENTRAL_BI_JWT_TOKEN`

### Optional (if you use these features)

- **Azure OpenAI:** `AZURE_OPENAI_KEY`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT`
- **Document Intelligence:** `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`, `AZURE_DOCUMENT_INTELLIGENCE_KEY`
- **Storage (Supabase):** `STORAGE_TYPE=supabase`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_BUCKET_NAME`
- **Storage (S3):** `STORAGE_TYPE=s3`, `AWS_S3_BUCKET_NAME`, `AWS_S3_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`

### Auth (optional)

Login uses hardcoded credentials in code (`lib/auth.ts`). For production you can later move them to env (e.g. `AUTH_USERNAME`, `AUTH_PASSWORD`) and update `lib/auth.ts` to read from `process.env`.

## 4. Redeploy after adding env vars

After saving environment variables, go to **Deployments** → open the three dots on the latest deployment → **Redeploy** (with “Use existing Build Cache” unchecked if you want a clean build).

## 5. Build and run locally (optional)

```bash
npm run build
npm run start
```

If `npm run build` fails, fix the reported errors before deploying again.

## Notes

- **Firebase:** Ensure your Firebase project allows the Vercel domain in authorized domains if you use Firebase Auth or similar.
- **RingCentral:** JWT tokens expire; replace them in Vercel env when they do.
- **Serverless:** API routes run as serverless functions. Cold starts and timeouts (e.g. 10–60 s) apply; long-running work may need a different approach.
