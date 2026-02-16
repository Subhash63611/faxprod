# Environment Variables Template

Here's what your `.env.local` file should contain:

## Required Variables

### RingCentral Configuration
```env
# RingCentral API Credentials (from Developer Portal)
RINGCENTRAL_CLIENT_ID=your_client_id_here
RINGCENTRAL_CLIENT_SECRET=your_client_secret_here

# Option 1: JWT Token (from RingCentral Developer Portal > Credentials > JWT)
# If you created a JWT credential, paste the JWT token here
# The code will automatically exchange it for an access token
RINGCENTRAL_JWT_TOKEN=your_jwt_token_here

# Option 2: Access Token (if you already have one)
# If you have an access token directly, use this instead of JWT_TOKEN
RINGCENTRAL_ACCESS_TOKEN=your_access_token_here

# RingCentral Refresh Token (Optional, but recommended for automatic token refresh)
# If provided, the SDK will automatically refresh expired tokens
RINGCENTRAL_REFRESH_TOKEN=your_refresh_token_here

# RingCentral Server (usually production)
RINGCENTRAL_SERVER=https://platform.ringcentral.com
```

### Firebase Configuration
```env
# Firebase Config (from Firebase Console > Project Settings > General)
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSy...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc123
```

### Azure OpenAI Configuration (for Medical Document Extraction)
```env
# Azure OpenAI credentials for medical document extraction
AZURE_OPENAI_ENDPOINT=https://your-endpoint.openai.azure.com/
AZURE_OPENAI_KEY=your_azure_openai_key_here
AZURE_OPENAI_DEPLOYMENT=gpt-35-turbo

# Azure Document Intelligence (for OCR - can reuse OpenAI endpoint/key if same resource)
# If your Document Intelligence is in a different resource, set these separately:
# AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT=https://your-doc-intelligence-endpoint.cognitiveservices.azure.com/
# AZURE_DOCUMENT_INTELLIGENCE_KEY=your_doc_intelligence_key_here
# Otherwise, the code will use AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_KEY
```

## Optional Variables

```env
# Storage Type (default: firestore-base64)
# Options: firestore-base64, supabase, s3, local
STORAGE_TYPE=firestore-base64
```

## Notes

- **Phone Number Format**: If using a phone number as username, use E.164 format:
  - US number: `+1234567890` (include country code +1)
  - Include the `+` sign
  - No spaces or dashes
  
- **Firebase**: Only Firestore is needed (Storage is NOT required for base64 storage)

- **Security**: Never commit `.env.local` to git (it's already in `.gitignore`)

