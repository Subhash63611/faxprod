import { db } from './firebase';
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  orderBy,
  where,
  Timestamp,
} from 'firebase/firestore';
import { FaxMessage } from './ringcentral';
import { createStorageAdapter, StorageAdapter } from './storage-adapter';

export interface StoredFax {
  id: string;
  ringCentralId: string;
  messageId: string;
  from: {
    phoneNumber: string;
    name?: string;
    location?: string;
  };
  to: Array<{
    phoneNumber: string;
    name?: string;
  }>;
  direction: 'Inbound' | 'Outbound';
  creationTime: string;
  readStatus: string;
  priority: string;
  messageStatus: string;
  faxResolution?: string;
  pageCount?: number;
  faxPageCount?: number;
  subject?: string;
  coverPageText?: string;
  documentUrl?: string; // Base64 data URL when using Firestore storage
  documentPath?: string;
  documentContentType?: string; // Content type for the document
  storedAt: Timestamp;
  createdAt: Timestamp; // When record was first created in DB
  updatedAt: Timestamp; // When record was last updated in DB
  isUploadedWAV: boolean; // Track if uploaded to WAV system
  isUploadedDA: boolean; // Track if uploaded to DA system
  isUploadedBoth: boolean; // Track if uploaded to both systems
  metadata?: Record<string, any>;
  // Additional fields from RingCentral API
  uri?: string;
  extensionId?: string;
  type?: string;
  availability?: string;
  lastModifiedTime?: string;
  attachments?: Array<{
    id: number;
    uri: string;
    type: string;
    contentType: string;
    errorCode?: string;
    message?: string;
    errors?: Array<any>;
  }>;
}

export class FaxStorageService {
  private collectionName = 'faxes';
  private storageAdapter: StorageAdapter;

  constructor() {
    this.storageAdapter = createStorageAdapter();
  }

  async faxExists(faxId: string): Promise<boolean> {
    try {
      const faxDoc = await getDocs(query(collection(db, this.collectionName), where('id', '==', faxId)));
      return !faxDoc.empty;
    } catch (error) {
      console.error('Error checking if fax exists:', error);
      return false;
    }
  }

  async storeFax(fax: FaxMessage, documentBuffer?: Buffer, documentContentType?: string): Promise<StoredFax> {
    try {
      // Ensure faxId is always a string
      const faxId = String(fax.id || fax.messageId || `fax_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
      
      if (!faxId || typeof faxId !== 'string') {
        throw new Error(`Invalid fax ID: ${faxId}. Fax must have either id or messageId.`);
      }
      
      // Check if fax already exists
      const exists = await this.faxExists(faxId);
      const now = Timestamp.now();
      
      const faxRef = doc(db, this.collectionName, faxId);

      // Upload document using the configured storage adapter
      let documentUrl: string | undefined;
      let documentPath: string | undefined;
      let storedDocumentContentType: string | undefined;

      if (documentBuffer && documentContentType) {
        try {
          // Convert buffer to base64
          const base64String = documentBuffer.toString('base64');
          const base64DataUrl = `data:${documentContentType};base64,${base64String}`;
          
          // Check file size (Firestore has 1MB document limit)
          const fileSizeMB = documentBuffer.length / (1024 * 1024);
          if (fileSizeMB > 0.9) {
            console.warn(`File is ${fileSizeMB.toFixed(2)}MB, close to Firestore 1MB limit. Consider using external storage.`);
          }

          documentUrl = base64DataUrl; // Store as base64 data URL
          storedDocumentContentType = documentContentType;
        } catch (error) {
          console.error('Error processing document:', error);
          // Continue without document URL - metadata will still be stored
        }
      }

      // Get existing fax data if it exists to preserve tracking fields
      let existingFax: StoredFax | null = null;
      if (exists) {
        const existingDoc = await getDocs(query(collection(db, this.collectionName), where('id', '==', faxId)));
        if (!existingDoc.empty) {
          existingFax = existingDoc.docs[0].data() as StoredFax;
        }
      }

      // Build storedFax object, only including defined fields (Firestore doesn't allow undefined)
      // Helper function to build from object without undefined values
      const fromObj: any = {
        phoneNumber: fax.from?.phoneNumber || '',
      };
      if (fax.from?.name) fromObj.name = fax.from.name;
      if ((fax.from as any)?.location) fromObj.location = (fax.from as any).location;

      // Helper function to build metadata without undefined values
      const metadataObj: any = {};
      if (fax.uri) metadataObj.uri = fax.uri;
      if (fax.type) metadataObj.type = fax.type;
      if (fax.availability) metadataObj.availability = fax.availability;
      if ((fax as any).lastModifiedTime) metadataObj.lastModifiedTime = (fax as any).lastModifiedTime;

      const storedFax: any = {
        id: faxId,
        ringCentralId: String(fax.id || ''),
        messageId: String(fax.messageId || ''),
        from: fromObj,
        to: Array.isArray(fax.to) ? fax.to : [],
        direction: fax.direction,
        creationTime: fax.creationTime,
        readStatus: fax.readStatus,
        priority: fax.priority || '',
        messageStatus: fax.messageStatus,
        storedAt: existingFax?.storedAt || now,
        createdAt: existingFax?.createdAt || now,
        updatedAt: now,
        isUploadedWAV: existingFax?.isUploadedWAV || false,
        isUploadedDA: existingFax?.isUploadedDA || false,
        isUploadedBoth: existingFax?.isUploadedBoth || false,
      };

      // Only add optional fields if they exist (not undefined)
      if (fax.faxResolution) storedFax.faxResolution = fax.faxResolution;
      if (fax.pageCount !== undefined) storedFax.pageCount = fax.pageCount;
      if ((fax as any).faxPageCount !== undefined) storedFax.faxPageCount = (fax as any).faxPageCount;
      if (fax.subject) storedFax.subject = fax.subject;
      if (fax.coverPageText) storedFax.coverPageText = fax.coverPageText;
      if (documentUrl) storedFax.documentUrl = documentUrl;
      if (documentPath) storedFax.documentPath = documentPath;
      if (storedDocumentContentType) storedFax.documentContentType = storedDocumentContentType;
      if (fax.uri) storedFax.uri = fax.uri;
      if ((fax as any).extensionId) storedFax.extensionId = (fax as any).extensionId;
      if (fax.type) storedFax.type = fax.type;
      if (fax.availability) storedFax.availability = fax.availability;
      if ((fax as any).attachments) storedFax.attachments = (fax as any).attachments;
      if (Object.keys(metadataObj).length > 0) storedFax.metadata = metadataObj;

      await setDoc(faxRef, storedFax, { merge: true });
      return storedFax;
    } catch (error) {
      console.error('Error storing fax:', error);
      throw error;
    }
  }

  async getAllFaxes(limit: number = 100): Promise<StoredFax[]> {
    try {
      const q = query(
        collection(db, this.collectionName),
        orderBy('creationTime', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      const faxes: StoredFax[] = [];
      
      querySnapshot.forEach((doc) => {
        faxes.push(doc.data() as StoredFax);
      });

      return faxes.slice(0, limit);
    } catch (error) {
      console.error('Error fetching faxes:', error);
      throw error;
    }
  }

  async getFaxById(id: string): Promise<StoredFax | null> {
    try {
      const faxRef = doc(db, this.collectionName, id);
      const faxDoc = await getDocs(query(collection(db, this.collectionName), where('id', '==', id)));
      
      if (faxDoc.empty) {
        return null;
      }

      return faxDoc.docs[0].data() as StoredFax;
    } catch (error) {
      console.error('Error fetching fax by ID:', error);
      throw error;
    }
  }

  private getFileExtension(contentType: string): string {
    const extensions: Record<string, string> = {
      'application/pdf': 'pdf',
      'image/tiff': 'tiff',
      'image/tif': 'tif',
      'image/png': 'png',
      'image/jpeg': 'jpg',
    };

    return extensions[contentType] || 'pdf';
  }

  async getFaxesByUploadStatus(isUploadedDA: boolean, readStatus?: string): Promise<StoredFax[]> {
    try {
      let q;
      if (readStatus) {
        q = query(
          collection(db, this.collectionName),
          where('isUploadedDA', '==', isUploadedDA),
          where('readStatus', '==', readStatus)
        );
      } else {
        q = query(
          collection(db, this.collectionName),
          where('isUploadedDA', '==', isUploadedDA)
        );
      }
      
      const querySnapshot = await getDocs(q);
      const faxes: StoredFax[] = [];
      
      querySnapshot.forEach((doc) => {
        faxes.push(doc.data() as StoredFax);
      });

      return faxes;
    } catch (error) {
      console.error('Error fetching faxes by upload status:', error);
      throw error;
    }
  }

  async updateReadStatus(faxId: string, readStatus: 'Read' | 'Unread'): Promise<void> {
    try {
      const faxRef = doc(db, this.collectionName, faxId);
      await setDoc(
        faxRef,
        {
          readStatus: readStatus,
          updatedAt: Timestamp.now(),
        },
        { merge: true }
      );
    } catch (error) {
      console.error('Error updating read status:', error);
      throw error;
    }
  }
}

