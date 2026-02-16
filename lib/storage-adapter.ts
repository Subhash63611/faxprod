/**
 * Storage Adapter Interface
 * Supports multiple storage backends for fax documents
 */

export interface StorageAdapter {
  uploadFile(
    buffer: Buffer,
    fileName: string,
    contentType: string
  ): Promise<{ url: string; path: string }>;
}

/**
 * Option 1: Supabase Storage (Recommended - Free tier available)
 */
export class SupabaseStorageAdapter implements StorageAdapter {
  private supabaseUrl: string;
  private supabaseKey: string;
  private bucketName: string;

  constructor() {
    this.supabaseUrl = process.env.SUPABASE_URL || '';
    this.supabaseKey = process.env.SUPABASE_ANON_KEY || '';
    this.bucketName = process.env.SUPABASE_BUCKET_NAME || 'faxes';
  }

  async uploadFile(
    buffer: Buffer,
    fileName: string,
    contentType: string
  ): Promise<{ url: string; path: string }> {
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(this.supabaseUrl, this.supabaseKey);

    const filePath = `faxes/${fileName}`;
    const { data, error } = await supabase.storage
      .from(this.bucketName)
      .upload(filePath, buffer, {
        contentType,
        upsert: true,
      });

    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`);
    }

    const { data: urlData } = supabase.storage
      .from(this.bucketName)
      .getPublicUrl(filePath);

    return {
      url: urlData.publicUrl,
      path: filePath,
    };
  }
}

/**
 * Option 2: AWS S3 Storage
 */
export class S3StorageAdapter implements StorageAdapter {
  private bucketName: string;
  private region: string;

  constructor() {
    this.bucketName = process.env.AWS_S3_BUCKET_NAME || '';
    this.region = process.env.AWS_S3_REGION || 'us-east-1';
  }

  async uploadFile(
    buffer: Buffer,
    fileName: string,
    contentType: string
  ): Promise<{ url: string; path: string }> {
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    const { GetObjectCommand } = await import('@aws-sdk/client-s3');

    const s3Client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    });

    const filePath = `faxes/${fileName}`;
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: filePath,
      Body: buffer,
      ContentType: contentType,
    });

    await s3Client.send(command);

    // Generate a presigned URL (valid for 1 year)
    const getObjectCommand = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: filePath,
    });

    const url = await getSignedUrl(s3Client, getObjectCommand, {
      expiresIn: 31536000, // 1 year
    });

    return {
      url,
      path: filePath,
    };
  }
}

/**
 * Store in Firestore as Base64 (Default - Works with Spark plan)
 * Files are stored directly in the fax document as base64 data URLs
 * Note: Firestore has a 1MB document size limit, so very large PDFs may not work
 */
export class FirestoreBase64Adapter implements StorageAdapter {
  async uploadFile(
    buffer: Buffer,
    fileName: string,
    contentType: string
  ): Promise<{ url: string; path: string }> {
    // Convert buffer to base64
    const base64Data = buffer.toString('base64');
    
    // Create data URL that can be used directly in the browser
    const dataUrl = `data:${contentType};base64,${base64Data}`;

    // Return data URL - the actual storage happens in the fax document itself
    // The fax-storage service will include this in the document
    return {
      url: dataUrl,
      path: fileName, // Just the filename for reference
    };
  }
}

/**
 * Option 4: Local Filesystem (Development only)
 */
export class LocalStorageAdapter implements StorageAdapter {
  private basePath: string;

  constructor() {
    this.basePath = process.env.LOCAL_STORAGE_PATH || './public/faxes';
  }

  async uploadFile(
    buffer: Buffer,
    fileName: string,
    contentType: string
  ): Promise<{ url: string; path: string }> {
    const fs = await import('fs/promises');
    const path = await import('path');

    const filePath = path.join(this.basePath, fileName);
    const dir = path.dirname(filePath);

    // Ensure directory exists
    await fs.mkdir(dir, { recursive: true });

    // Write file
    await fs.writeFile(filePath, buffer);

    // Return public URL (assuming files are served from /faxes)
    return {
      url: `/faxes/${fileName}`,
      path: filePath,
    };
  }
}

/**
 * Storage Factory - Creates the appropriate adapter based on environment variables
 * Default: Firestore Base64 (works with Spark plan, stores files in same document)
 */
export function createStorageAdapter(): StorageAdapter {
  const storageType = process.env.STORAGE_TYPE || 'firestore-base64';

  switch (storageType) {
    case 'supabase':
      if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
        throw new Error(
          'Supabase storage requires SUPABASE_URL and SUPABASE_ANON_KEY environment variables'
        );
      }
      return new SupabaseStorageAdapter();

    case 's3':
      if (
        !process.env.AWS_S3_BUCKET_NAME ||
        !process.env.AWS_ACCESS_KEY_ID ||
        !process.env.AWS_SECRET_ACCESS_KEY
      ) {
        throw new Error(
          'S3 storage requires AWS_S3_BUCKET_NAME, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY environment variables'
        );
      }
      return new S3StorageAdapter();

    case 'local':
      return new LocalStorageAdapter();

    case 'firestore-base64':
    default:
      // Default: Store files as base64 in Firestore (works with Spark plan)
      return new FirestoreBase64Adapter();
  }
}

