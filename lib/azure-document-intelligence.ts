import { DocumentAnalysisClient, AzureKeyCredential } from '@azure/ai-form-recognizer';

export class AzureDocumentIntelligenceService {
  private client: DocumentAnalysisClient;
  private endpoint: string;

  constructor() {
    // Try to get Document Intelligence endpoint, or derive from OpenAI endpoint
    // Document Intelligence endpoint format: https://your-resource.cognitiveservices.azure.com/
    this.endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || '';
    
    // If not set, try to derive from OpenAI endpoint (if same resource)
    if (!this.endpoint && process.env.AZURE_OPENAI_ENDPOINT) {
      // OpenAI endpoint: https://your-resource.openai.azure.com/
      // Doc Intelligence: https://your-resource.cognitiveservices.azure.com/
      this.endpoint = process.env.AZURE_OPENAI_ENDPOINT.replace('/openai.azure.com', '.cognitiveservices.azure.com');
    }
    
    const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY || 
                   process.env.AZURE_OPENAI_KEY || '';

    if (!this.endpoint || !apiKey) {
      throw new Error('Azure Document Intelligence configuration missing. Please set AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and AZURE_DOCUMENT_INTELLIGENCE_KEY (or reuse AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_KEY if same resource)');
    }

    // Ensure endpoint doesn't have trailing slash
    this.endpoint = this.endpoint.replace(/\/$/, '');
    
    this.client = new DocumentAnalysisClient(this.endpoint, new AzureKeyCredential(apiKey));
  }

  /**
   * Extract text from PDF using Azure Document Intelligence
   * This is much faster and more accurate than Tesseract for medical documents
   */
  async extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
    try {
      console.log('Using Azure Document Intelligence for text extraction...');
      
      // Use the prebuilt-read model for general text extraction
      // For medical documents, you could also use a custom model trained on medical forms
      const poller = await this.client.beginAnalyzeDocument('prebuilt-read', pdfBuffer);
      const result = await poller.pollUntilDone();

      if (!result.content) {
        throw new Error('No content extracted from document');
      }

      // Extract all text content
      let fullText = result.content || '';

      // Also extract text from pages if available for better structure
      if (result.pages && result.pages.length > 0) {
        const pageTexts: string[] = [];
        result.pages.forEach((page, index) => {
          if (page.lines && page.lines.length > 0) {
            const pageText = page.lines.map((line: any) => line.content).join('\n');
            pageTexts.push(`--- Page ${index + 1} ---\n${pageText}`);
          }
        });
        if (pageTexts.length > 0 && pageTexts.join('\n\n').length > fullText.length) {
          fullText = pageTexts.join('\n\n');
        }
      }

      // Clean up text
      const cleanedText = this.cleanText(fullText);

      if (cleanedText.trim().length < 50) {
        throw new Error('Document Intelligence extracted too little text. Document may be unreadable.');
      }

      console.log(`Extracted ${cleanedText.length} characters using Azure Document Intelligence`);
      return cleanedText;
    } catch (error: any) {
      console.error('Azure Document Intelligence extraction error:', error);
      throw new Error(`Document Intelligence failed: ${error.message}`);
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

