# Medical Document Processing Flow

## Overview
This document outlines the architecture and flow for intelligently processing medical fax documents, extracting information, and filling templates.

## High-Level Flow

```
Firebase (Faxes with isUploadedWAV=false)
    ↓
1. Document Retrieval & Preprocessing
    ↓
2. Document Type Classification
    ↓
3. OCR/Text Extraction (if needed)
    ↓
4. Information Extraction (NLP/ML)
    ↓
5. Data Validation & Normalization
    ↓
6. Template Filling
    ↓
7. Update Firebase (mark isUploadedWAV=true)
```

## Detailed Architecture

### Phase 1: Document Retrieval & Preprocessing

**API Endpoint**: `/api/medical-documents/process-pending`

**Steps**:
1. Query Firebase for faxes where `isUploadedWAV = false` AND `documentUrl` exists
2. Decode base64 PDF to Buffer
3. Convert PDF to images (if needed for OCR)
4. Extract text from PDF (native text or OCR)

**Technologies**:
- `pdf-parse` - Extract text from PDFs with native text
- `pdf2pic` or `pdf-lib` - Convert PDF pages to images
- `sharp` - Image preprocessing (enhance quality for OCR)

### Phase 2: Document Type Classification

**Purpose**: Identify what type of medical document it is (prescription, lab report, referral, etc.)

**Approach**:
1. **Rule-based Classification** (Initial):
   - Keyword matching for document types
   - Header/footer analysis
   - Layout pattern recognition

2. **ML-based Classification** (Advanced):
   - Train a classifier using document samples
   - Use pre-trained models (BERT, medical domain models)
   - Document layout analysis

**Document Types to Detect**:
- Prescription
- Lab Report
- Medical Referral
- Insurance Claim
- Medical Record
- Discharge Summary
- Authorization Form

**Technologies**:
- `@tensorflow/tfjs-node` - ML classification
- `natural` - NLP for keyword extraction
- Custom regex patterns for medical document headers

### Phase 3: OCR/Text Extraction

**When Needed**:
- Scanned documents (image-based PDFs)
- Poor quality faxes
- Handwritten notes

**Technologies**:
1. **Tesseract.js** (Free, Open Source):
   - Good for typed text
   - Can be trained for medical terminology
   - Works in Node.js

2. **Google Cloud Vision API** (Paid, High Accuracy):
   - Better accuracy
   - Handles medical documents well
   - Supports handwriting

3. **AWS Textract** (Paid, Medical-specific):
   - Medical document understanding
   - Form extraction
   - Table extraction

**Recommendation**: Start with Tesseract.js, upgrade to cloud APIs if needed

### Phase 4: Information Extraction (The Intelligence Layer)

This is the core of the system. Multiple approaches:

#### 4.1 Named Entity Recognition (NER)

**Extract**:
- Patient Name
- Date of Birth
- Medical Record Number
- Provider Name
- Diagnosis Codes (ICD-10)
- Procedure Codes (CPT)
- Medications
- Dosages
- Dates

**Technologies**:
1. **spaCy with Medical Models**:
   ```javascript
   // Use medical NER models
   - scispacy (biomedical NLP)
   - medspacy (clinical NLP)
   ```

2. **Custom Regex Patterns**:
   - Phone numbers
   - Dates (multiple formats)
   - Medical codes (ICD-10, CPT)
   - Dosage patterns

3. **LLM-based Extraction** (Advanced):
   - OpenAI GPT-4 with medical prompts
   - Claude (Anthropic) - good for structured extraction
   - Local LLMs (Llama 2, Medical variants)

#### 4.2 Structured Data Extraction

**For Forms/Tables**:
- Use layout analysis
- Detect form fields
- Extract table data
- Map to template structure

**Technologies**:
- `pdf-lib` - Form field extraction
- `tabula-js` - Table extraction
- Custom layout analysis

#### 4.3 Medical-Specific Extraction

**Key Medical Entities**:
```javascript
{
  patient: {
    name: string,
    dob: Date,
    mrn: string,
    phone: string,
    address: string
  },
  provider: {
    name: string,
    npi: string,
    specialty: string,
    phone: string
  },
  visit: {
    date: Date,
    chiefComplaint: string,
    diagnosis: string[],
    procedures: string[],
    medications: Array<{
      name: string,
      dosage: string,
      frequency: string,
      duration: string
    }>
  },
  labResults: Array<{
    test: string,
    value: string,
    unit: string,
    referenceRange: string
  }>
}
```

### Phase 5: Data Validation & Normalization

**Validation Rules**:
- Date format normalization
- Phone number formatting
- Medical code validation (ICD-10, CPT)
- Dosage unit standardization
- Address normalization

**Technologies**:
- Custom validation functions
- Medical code lookup APIs
- Address validation services

### Phase 6: Template Filling

**Template Structure**:
```javascript
interface MedicalDocumentTemplate {
  documentType: string;
  extractedData: ExtractedMedicalData;
  confidence: {
    overall: number; // 0-1
    fields: Record<string, number>;
  };
  missingFields: string[];
  filledTemplate: Record<string, any>;
}
```

**Approach**:
1. Map extracted data to template fields
2. Handle missing data intelligently
3. Calculate confidence scores
4. Flag uncertain extractions for review

### Phase 7: Update & Storage

1. Store extracted data in Firebase
2. Mark `isUploadedWAV = true`
3. Store extraction metadata (confidence, method used)
4. Store filled template

## Recommended Technology Stack

### Core Processing
- **PDF Parsing**: `pdf-parse`, `pdf-lib`
- **OCR**: `tesseract.js` (free) or Google Cloud Vision (paid)
- **Image Processing**: `sharp`

### NLP/ML
- **NER**: `spaCy` with medical models OR `natural` (simpler)
- **LLM**: OpenAI API or Anthropic Claude (for complex extraction)
- **Classification**: TensorFlow.js or scikit-learn (Python service)

### Data Processing
- **Validation**: Custom functions + medical code APIs
- **Normalization**: Custom utilities
- **Template Engine**: Handlebars or Mustache

## Implementation Phases

### Phase 1: MVP (Basic Extraction)
1. PDF text extraction
2. Simple regex-based extraction
3. Basic template filling
4. Manual review flagging

### Phase 2: Enhanced (OCR + Better NER)
1. Add OCR for scanned docs
2. Implement spaCy NER
3. Better classification
4. Confidence scoring

### Phase 3: Advanced (ML/AI)
1. LLM-based extraction
2. Learning from corrections
3. Auto-improvement
4. Multi-document correlation

## Sample Code Structure

```
lib/
  medical-document-processor/
    ├── document-retriever.ts      # Get docs from Firebase
    ├── pdf-processor.ts           # PDF parsing & OCR
    ├── document-classifier.ts     # Classify document type
    ├── extractors/
    │   ├── patient-extractor.ts
    │   ├── provider-extractor.ts
    │   ├── medication-extractor.ts
    │   └── lab-results-extractor.ts
    ├── validators/
    │   ├── date-validator.ts
    │   ├── medical-code-validator.ts
    │   └── dosage-validator.ts
    ├── template-filler.ts         # Fill templates
    └── confidence-calculator.ts   # Calculate confidence scores

app/api/
  medical-documents/
    ├── process-pending/route.ts   # Main processing endpoint
    ├── extract/route.ts           # Single document extraction
    └── validate/route.ts          # Validate extraction
```

## Confidence Scoring

Each extracted field should have a confidence score:
- **High (0.8-1.0)**: Clear extraction, multiple validations passed
- **Medium (0.5-0.8)**: Likely correct, some uncertainty
- **Low (<0.5)**: Uncertain, needs manual review

## Error Handling

1. **Failed OCR**: Retry with different settings, flag for manual review
2. **Unclear Document**: Flag for manual review
3. **Low Confidence**: Store but flag for review
4. **Missing Critical Fields**: Don't mark as processed, flag for review

## Next Steps

1. Start with Phase 1 (MVP)
2. Test on sample documents
3. Iterate based on accuracy
4. Add OCR when needed
5. Enhance with ML/AI gradually

