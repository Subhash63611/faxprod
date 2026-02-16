import OpenAI from 'openai';

interface ExtractionResult {
  patient: {
    name: string | null;
    dob: string | null;
    mrn: string | null;
    phone: string | null;
  };
  provider: {
    name: string | null;
    phone: string | null;
  };
  document: {
    type: string | null;
    date: string | null;
  };
  clinical: {
    diagnoses: string[];
    medications: Array<{
      name: string;
      dosage: string;
      frequency: string;
      duration: string;
    }>;
  };
}

export class AzureOpenAIService {
  private client: OpenAI;
  private deployment: string;

  constructor() {
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
    const apiKey = process.env.AZURE_OPENAI_KEY;
    const deployment = process.env.AZURE_OPENAI_DEPLOYMENT;

    if (!endpoint || !apiKey || !deployment) {
      throw new Error('Azure OpenAI configuration missing. Please set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_KEY, and AZURE_OPENAI_DEPLOYMENT');
    }

    this.deployment = deployment;
    
    // Use OpenAI SDK with Azure configuration
    this.client = new OpenAI({
      apiKey: apiKey,
      baseURL: `${endpoint}/openai/deployments/${deployment}`,
      defaultQuery: { 'api-version': '2024-02-15-preview' },
      defaultHeaders: {
        'api-key': apiKey,
      },
    });
  }

  async extractMedicalData(ocrText: string, metadata?: { subject?: string; creationTime?: string }): Promise<ExtractionResult> {
    const systemPrompt = `You are a medical document parser. Extract structured information from OCR text of scanned medical documents.

Rules:
1. Extract ONLY information that is clearly present in the text
2. If a field is not found, set it to null or empty string/array
3. Do NOT guess or invent data
4. Output ONLY valid JSON, no additional text or explanation
5. For dates, use YYYY-MM-DD format if possible
6. For medications, extract name, dosage, frequency, and duration if available

Document types can be: "prescription", "lab_report", "referral", "medical_record", "authorization", or "other"`;

    const userPrompt = `Extract medical information from the following OCR text and return it as JSON matching this exact structure:

{
  "patient": {
    "name": "",
    "dob": "",
    "mrn": "",
    "phone": ""
  },
  "provider": {
    "name": "",
    "phone": ""
  },
  "document": {
    "type": "",
    "date": ""
  },
  "clinical": {
    "diagnoses": [],
    "medications": [
      {
        "name": "",
        "dosage": "",
        "frequency": "",
        "duration": ""
      }
    ]
  }
}

${metadata?.subject ? `Fax Subject: ${metadata.subject}\n` : ''}${metadata?.creationTime ? `Fax Date: ${metadata.creationTime}\n` : ''}
OCR Text:
\`\`\`
${ocrText}
\`\`\`

Return ONLY the JSON object, no other text.`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.deployment,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.1, // Low temperature for deterministic extraction
        max_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content || '';
      if (!content) {
        throw new Error('No response from Azure OpenAI');
      }

      // Extract JSON from response (handle cases where there might be markdown code blocks)
      let jsonText = content.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const extracted = JSON.parse(jsonText) as ExtractionResult;
      
      // Validate and normalize the result
      return {
        patient: {
          name: extracted.patient?.name || null,
          dob: extracted.patient?.dob || null,
          mrn: extracted.patient?.mrn || null,
          phone: extracted.patient?.phone || null,
        },
        provider: {
          name: extracted.provider?.name || null,
          phone: extracted.provider?.phone || null,
        },
        document: {
          type: extracted.document?.type || null,
          date: extracted.document?.date || null,
        },
        clinical: {
          diagnoses: Array.isArray(extracted.clinical?.diagnoses) ? extracted.clinical.diagnoses : [],
          medications: Array.isArray(extracted.clinical?.medications) ? extracted.clinical.medications : [],
        },
      };
    } catch (error: any) {
      console.error('Azure OpenAI extraction error:', error);
      throw new Error(`Failed to extract medical data: ${error.message}`);
    }
  }
}
