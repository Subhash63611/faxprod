# Fax Automation Tool

A Next.js application that automatically fetches faxes from RingCentral, stores them in Firebase Firestore (with base64 file storage), and provides a dashboard to monitor everything.

## Features

- 🔄 Automatic fax synchronization from RingCentral (past 2 days by default)
- 📦 Stores fax metadata and documents in Firebase Firestore (base64 encoding - works with Spark plan)
- 📊 Simple dashboard to view and monitor all faxes
- 🔍 Filter by date range
- 📄 View and download fax documents directly from Firestore

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

**RingCentral Credentials:**
- Get your `RINGCENTRAL_CLIENT_ID` and `RINGCENTRAL_CLIENT_SECRET` from your RingCentral developer account
- Set `RINGCENTRAL_USERNAME` - can be:
  - Phone number in E.164 format (e.g., `+1234567890`)
  - Email address
  - Extension number
- Set `RINGCENTRAL_PASSWORD` (your RingCentral account password)
- `RINGCENTRAL_SERVER` is typically `https://platform.ringcentral.com` for production

**Firebase Configuration:**
- Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
- Enable Firestore Database (Spark plan is sufficient - no Storage needed)
- Copy your Firebase config values from Project Settings → General → Your apps
- **Note**: Files are stored as base64 in Firestore documents (works with free Spark plan)

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

## Usage

1. **Sync Faxes**: Click the "Sync Faxes" button to fetch faxes from RingCentral for the specified number of days (default: 2 days)
2. **View Faxes**: All synced faxes will appear in the dashboard with details like:
   - Direction (Inbound/Outbound)
   - From/To phone numbers
   - Date and time
   - Page count
   - Document download link
3. **Monitor**: The dashboard automatically refreshes after syncing to show the latest faxes

## API Endpoints

- `POST /api/faxes/sync` - Sync faxes from RingCentral
  - Body: `{ "daysBack": 2 }` (optional, defaults to 2)
  
- `GET /api/faxes/list` - Get all stored faxes
  - Query params: `limit` (optional, defaults to 100)
  
- `GET /api/faxes/[id]` - Get a specific fax by ID

## Project Structure

```
├── app/
│   ├── api/
│   │   └── faxes/
│   │       ├── sync/route.ts      # Sync faxes from RingCentral
│   │       ├── list/route.ts      # List all faxes
│   │       └── [id]/route.ts      # Get specific fax
│   ├── page.tsx                   # Dashboard UI
│   ├── page.module.css            # Dashboard styles
│   └── layout.tsx                 # Root layout
├── lib/
│   ├── ringcentral.ts             # RingCentral API service
│   ├── firebase.ts                # Firebase configuration
│   └── fax-storage.ts             # Firebase storage service
└── .env.local                     # Environment variables (create this)
```

## Technologies

- **Next.js 14** - React framework with API routes
- **RingCentral SDK** - RingCentral API integration
- **Firebase Firestore** - Database with base64 file storage (works with Spark plan)
- **TypeScript** - Type safety
- **date-fns** - Date formatting

## Storage

This application uses **Firestore with base64 encoding** to store both metadata and documents in the same place. This approach:
- ✅ Works with Firebase Spark (free) plan
- ✅ No additional storage service needed
- ✅ Files stored directly in Firestore documents
- ⚠️ Limited to ~1MB per document (most faxes are well under this limit)

For larger files or production use, you can switch to Supabase Storage or AWS S3 by setting `STORAGE_TYPE` in your environment variables.

## Notes

- Faxes are stored with their metadata in Firestore
- Fax documents (PDFs/TIFFs) are stored as base64 data URLs in the same Firestore document
- The sync process downloads and stores documents automatically
- The dashboard shows the most recent faxes first
- Files are displayed using data URLs, so they work directly in the browser

