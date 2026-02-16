# Setup Guide

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   - Copy `.env.example` to `.env.local`
   - Fill in your RingCentral credentials
   - Fill in your Firebase configuration

3. **Set up Firebase:**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Create a new project (or use existing)
   - Enable **Firestore Database** (start in test mode for development)
   - **Note**: Firebase Storage is NOT needed - files are stored as base64 in Firestore (works with Spark/free plan)
   - Go to Project Settings → General → Your apps
   - Copy the config values to your `.env.local`
   - You only need: `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, and `appId`

4. **Firestore Index (if needed):**
   - If you get an index error when querying, Firebase will provide a link to create the index
   - Or manually create a composite index on the `faxes` collection:
     - Field: `creationTime`, Order: Descending

5. **Run the app:**
   ```bash
   npm run dev
   ```

## RingCentral Setup

1. Go to [RingCentral Developer Portal](https://developer.ringcentral.com/)
2. Create a new app or use existing app
3. Get your **Client ID** and **Client Secret**
4. Set up credentials in `.env.local`:
   - `RINGCENTRAL_USERNAME`: Your phone number (E.164 format: `+1234567890`), email, or extension
   - `RINGCENTRAL_PASSWORD`: Your RingCentral account password
5. Make sure your app has the following permissions:
   - `ReadMessages` - to read fax messages
   - `ReadMessageContent` - to download fax documents

## Testing

1. Open http://localhost:3000
2. Click "Sync Faxes" button
3. Wait for the sync to complete
4. View the synced faxes in the dashboard

## Troubleshooting

### Authentication Errors
- Verify your RingCentral credentials are correct
- Check that your app has the required permissions
- Ensure you're using the correct server URL (production vs sandbox)

### Firebase Errors
- Verify all Firebase environment variables are set
- Check that Firestore Database is enabled (Storage is NOT needed)
- Ensure your Firebase project has the correct permissions
- If you get a document size error, the fax file may be too large (>1MB). Most faxes are much smaller.

### No Faxes Found
- Check that you have faxes in your RingCentral account for the selected date range
- Verify the date range is correct (default is 2 days back)
- Check the browser console for any API errors

