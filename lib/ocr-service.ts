import { createWorker } from 'tesseract.js';

export class OCRService {
  private worker: any = null;

  async initialize() {
    if (!this.worker) {
      this.worker = await createWorker('eng');
      // Configure for better medical document recognition
      await this.worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,/-:()[]{}@#$%&*+=\'";!? ',
      });
    }
    return this.worker;
  }

  async terminate() {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
    }
  }

  /**
   * Try to extract text directly from PDF (if it has native text layer)
   * This is MUCH faster than OCR for PDFs with text
   */
  private async extractNativeText(pdfBuffer: Buffer): Promise<string | null> {
    try {
      // pdf-parse is a CommonJS module, use require-style import
      const pdfParseModule = require('pdf-parse');
      const data = await pdfParseModule(pdfBuffer);
      const text = data.text || '';
      
      // If we got substantial text (more than 100 chars), use it
      if (text.trim().length > 100) {
        console.log(`Extracted ${text.length} characters using native PDF text (fast method)`);
        return text;
      }
      
      return null;
    } catch (error) {
      console.log('Native text extraction failed, will use OCR:', error);
      return null;
    }
  }

  /**
   * Convert base64 PDF to images and extract text using OCR
   * Optimized: Tries native text first, then OCR if needed
   */
  async extractTextFromPDF(base64DataUrl: string): Promise<string> {
    try {
      // Extract base64 data (remove data URL prefix)
      const base64Match = base64DataUrl.match(/^data:.*?;base64,(.+)$/);
      if (!base64Match) {
        throw new Error('Invalid base64 data URL format');
      }

      const base64Data = base64Match[1];
      const pdfBuffer = Buffer.from(base64Data, 'base64');

      console.log(`Processing PDF (size: ${pdfBuffer.length} bytes)...`);

      // Step 1: Try to extract native text first (FAST - milliseconds)
      const nativeText = await this.extractNativeText(pdfBuffer);
      if (nativeText) {
        return this.cleanText(nativeText);
      }

      console.log('No native text found, using OCR (this may take 30-60 seconds)...');

      // Step 2: Use OCR for scanned documents (SLOW - but necessary)
      // Tesseract can handle PDFs directly in some cases
      const worker = await this.initialize();

      // Try direct PDF OCR first (faster than converting to images)
      try {
        const { data: { text } } = await worker.recognize(pdfBuffer);
        
        if (text && text.trim().length > 50) {
          const cleanedText = this.cleanText(text);
          console.log(`OCR extracted ${cleanedText.length} characters`);
          return cleanedText;
        }
      } catch (directError) {
        console.log('Direct PDF OCR failed, trying alternative method...', directError);
      }

      // Last resort: Use Tesseract OCR on the PDF
      // This is slow but necessary for scanned documents
      console.log('Using Tesseract OCR (this will take 30-60 seconds)...');
      console.log('💡 Tip: For faster processing, consider using Azure Document Intelligence');
      
      const { data: { text } } = await worker.recognize(pdfBuffer);
      
      if (!text || text.trim().length < 50) {
        throw new Error('OCR extracted too little text. Document may be unreadable or too low quality.');
      }

      const cleanedText = this.cleanText(text);

      if (cleanedText.trim().length < 50) {
        throw new Error('OCR extracted too little text. Document may be unreadable.');
      }

      console.log(`OCR completed: ${cleanedText.length} characters extracted`);
      return cleanedText;
    } catch (error: any) {
      console.error('OCR extraction error:', error);
      throw new Error(`OCR failed: ${error.message}`);
    }
  }

  /**
   * Clean and normalize extracted text
   */
  private cleanText(text: string): string {
    // Remove excessive whitespace
    let cleaned = text.replace(/\s+/g, ' ');
    
    // Normalize line breaks
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    
    return cleaned.trim();
  }
}
