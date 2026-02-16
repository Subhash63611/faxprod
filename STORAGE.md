# Storage Configuration

This application uses **Firestore with base64 encoding** as the default storage method. This approach stores both metadata and files in the same Firestore document, making it perfect for the Firebase Spark (free) plan.

## How It Works

1. **Metadata Storage**: All fax metadata (from/to, date, status, etc.) is stored in Firestore documents
2. **File Storage**: Fax documents (PDFs/TIFFs) are converted to base64 and stored as data URLs in the same document
3. **Display**: The browser can directly display base64 data URLs, so files work immediately

## Benefits

✅ **Works with Spark Plan**: No Firebase Storage needed  
✅ **Simple Setup**: Only requires Firestore (no additional services)  
✅ **All-in-One**: Metadata and files in the same place  
✅ **Direct Display**: Files work directly in browser via data URLs  

## Limitations

⚠️ **File Size Limit**: Firestore has a 1MB document size limit  
- Most faxes are well under this limit (typically 50-200KB)  
- If a file exceeds 1MB, you'll see a warning in the console  
- For larger files, consider using Supabase Storage or AWS S3  

## Alternative Storage Options

If you need to store larger files, you can switch to:

### Supabase Storage (Free tier available)
```env
STORAGE_TYPE=supabase
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_BUCKET_NAME=faxes
```

### AWS S3 (Free tier available)
```env
STORAGE_TYPE=s3
AWS_S3_BUCKET_NAME=your_bucket_name
AWS_S3_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
```

### Local Filesystem (Development only)
```env
STORAGE_TYPE=local
LOCAL_STORAGE_PATH=./public/faxes
```

## Default Configuration

By default, the app uses `STORAGE_TYPE=firestore-base64` (or no `STORAGE_TYPE` set). No additional configuration needed - just set up your Firebase Firestore and you're good to go!

