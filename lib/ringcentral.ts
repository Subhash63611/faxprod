import { SDK } from '@ringcentral/sdk';

export type RingCentralAccount = 'lhc' | 'beth_israel';

interface RingCentralConfig {
  clientId: string;
  clientSecret: string;
  server: string;
  accessToken?: string;
  refreshToken?: string;
  jwtToken?: string; // JWT token to exchange for access token
}

function getConfigForAccount(account: RingCentralAccount): RingCentralConfig {
  const prefix = account === 'lhc' ? 'RINGCENTRAL_LHC_' : 'RINGCENTRAL_BI_';
  const rawJwt = process.env[`${prefix}JWT_TOKEN`] || '';
  const cleanedJwt = rawJwt.trim().replace(/^["']|["']$/g, '');
  const rawAccess = process.env[`${prefix}ACCESS_TOKEN`] || '';
  const cleanedAccess = rawAccess.trim().replace(/^["']|["']$/g, '');
  return {
    clientId: process.env[`${prefix}CLIENT_ID`] || '',
    clientSecret: process.env[`${prefix}CLIENT_SECRET`] || '',
    server: process.env[`${prefix}SERVER`] || 'https://platform.ringcentral.com',
    accessToken: cleanedAccess || undefined,
    refreshToken: process.env[`${prefix}REFRESH_TOKEN`]?.trim() || undefined,
    jwtToken: cleanedJwt || undefined,
  };
}

interface FaxMessage {
  id: string;
  uri: string;
  messageId: string;
  from: {
    phoneNumber: string;
    name?: string;
  };
  to: Array<{
    phoneNumber: string;
    name?: string;
  }>;
  direction: 'Inbound' | 'Outbound';
  type: string;
  creationTime: string;
  readStatus: string;
  priority: string;
  attachments?: Array<{
    id: string;
    uri: string;
    type: string;
    contentType: string;
    vmDuration?: number;
  }>;
  availability: string;
  subject?: string;
  messageStatus: string;
  faxResolution?: string;
  pageCount?: number;
  coverPageText?: string;
}

class RingCentralService {
  private sdk: SDK;
  private platform: any;
  private config: RingCentralConfig;
  private account: RingCentralAccount;

  constructor(account: RingCentralAccount = 'beth_israel') {
    this.account = account;
    this.config = getConfigForAccount(account);

    this.sdk = new SDK({
      clientId: this.config.clientId,
      clientSecret: this.config.clientSecret,
      server: this.config.server,
    });

    this.platform = this.sdk.platform();
  }

  private async exchangeJwtForAccessToken(jwtToken: string): Promise<{ access_token: string; refresh_token?: string; expires_in: number }> {
    const tokenUrl = `${this.config.server}/restapi/oauth/token`;
    
    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwtToken,
    });

    // Use Basic Auth with client ID and secret
    const authHeader = 'Basic ' + Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64');

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to exchange JWT for access token: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    return data;
  }

  async authenticate(): Promise<void> {
    try {
      // If we have a JWT token, always exchange it for a fresh access token
      // This ensures we always have a valid token (access tokens expire quickly)
      if (this.config.jwtToken) {
        console.log('Exchanging JWT token for access token...');
        const tokenData = await this.exchangeJwtForAccessToken(this.config.jwtToken);
        this.config.accessToken = tokenData.access_token;
        if (tokenData.refresh_token) {
          this.config.refreshToken = tokenData.refresh_token;
        }
        console.log(`Access token obtained (expires in ${tokenData.expires_in} seconds)`);
        return;
      }

      // If access token is provided directly (and no JWT), use it
      if (this.config.accessToken) {
        // Store the access token for direct API calls
        // We don't need to set it in the SDK since we're making direct HTTP calls
        console.log('RingCentral authentication successful (using provided access token)');
        return;
      }

      // Otherwise, try to refresh if we have a refresh token
      if (this.config.refreshToken) {
        await this.platform.refresh();
        console.log('RingCentral authentication successful (refreshed token)');
        return;
      }

      const prefix = this.account === 'lhc' ? 'RINGCENTRAL_LHC_' : 'RINGCENTRAL_BI_';
      throw new Error(`No access token or JWT for ${this.account}. Set ${prefix}JWT_TOKEN (or ${prefix}ACCESS_TOKEN) in .env.local.`);
    } catch (error: any) {
      console.error('RingCentral authentication failed:', error);
      const errorMessage = error?.message || 'Unknown error';
      throw new Error(`Failed to authenticate with RingCentral: ${errorMessage}`);
    }
  }

  private async makeApiCall(endpoint: string, options: RequestInit = {}): Promise<Response> {
    if (!this.config.accessToken) {
      throw new Error('Access token is required');
    }

    // Ensure token is trimmed (remove any accidental whitespace)
    const token = this.config.accessToken.trim();

    const url = `${this.config.server}${endpoint}`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    };

    return fetch(url, {
      ...options,
      headers,
    });
  }

  async getFaxesByDateRange(
    startDate: Date,
    endDate: Date,
    options?: { phoneNumber?: string; direction?: 'Inbound' | 'Outbound' }
  ): Promise<FaxMessage[]> {
    try {
      if (!this.config.accessToken) {
        throw new Error(`RingCentral access token is required for account "${this.account}". Check ${this.account === 'lhc' ? 'RINGCENTRAL_LHC_' : 'RINGCENTRAL_BI_'}JWT_TOKEN in .env.local.`);
      }

      const startTime = startDate.toISOString();
      const endTime = endDate.toISOString();

      // Build query parameters
      const params = new URLSearchParams({
        messageType: 'Fax',
        dateFrom: startTime,
        dateTo: endTime,
        perPage: '1000',
      });

      // Optional server-side filters
      if (options?.phoneNumber) {
        params.append('phoneNumber', options.phoneNumber);
      }
      if (options?.direction) {
        params.append('direction', options.direction);
      }

      // Fetch fax messages using direct API call
      const response = await this.makeApiCall(
        `/restapi/v1.0/account/~/extension/~/message-store?${params.toString()}`
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`RingCentral API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      const faxMessages: FaxMessage[] = data.records || [];

      // Filter only fax messages and enrich with attachment details
      const enrichedFaxes = await Promise.all(
        faxMessages.map(async (fax) => {
          if (fax.attachments && fax.attachments.length > 0) {
            // Get attachment details
            const attachmentDetails = await Promise.all(
              fax.attachments.map(async (attachment) => {
                try {
                  // Extract the path from the full URI
                  // Handle both full URLs and relative paths
                  let attachmentPath: string;
                  if (attachment.uri.startsWith('http://') || attachment.uri.startsWith('https://')) {
                    // Full URL - extract the path
                    const url = new URL(attachment.uri);
                    attachmentPath = url.pathname + url.search;
                  } else {
                    // Already a path
                    attachmentPath = attachment.uri;
                  }
                  
                  const attachmentResponse = await this.makeApiCall(attachmentPath);
                  const attachmentData = await attachmentResponse.json();
                  return {
                    ...attachment,
                    ...attachmentData,
                  };
                } catch (error) {
                  console.error(`Failed to fetch attachment ${attachment.id}:`, error);
                  return attachment;
                }
              })
            );
            return { ...fax, attachments: attachmentDetails };
          }
          return fax;
        })
      );

      return enrichedFaxes;
    } catch (error) {
      console.error('Error fetching faxes:', error);
      throw error;
    }
  }

  async getFaxes(
    daysBack: number = 2,
    options?: { phoneNumber?: string; direction?: 'Inbound' | 'Outbound' }
  ): Promise<FaxMessage[]> {
    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);
    
    return this.getFaxesByDateRange(startDate, endDate, options);
  }

  async getFaxById(faxUri: string): Promise<FaxMessage> {
    try {
      // Ensure we're authenticated (this will exchange JWT if needed)
      await this.authenticate();
      
      if (!this.config.accessToken) {
        throw new Error(`RingCentral access token is required for account "${this.account}". Check ${this.account === 'lhc' ? 'RINGCENTRAL_LHC_' : 'RINGCENTRAL_BI_'}JWT_TOKEN in .env.local.`);
      }

      // Extract the path from the full URI
      let faxPath: string;
      if (faxUri.startsWith('http://') || faxUri.startsWith('https://')) {
        const url = new URL(faxUri);
        faxPath = url.pathname + url.search;
      } else {
        faxPath = faxUri;
      }

      const response = await this.makeApiCall(faxPath);

      if (!response.ok) {
        const errorText = await response.text();
        
        // If we get 401, try to re-authenticate and retry once
        if (response.status === 401 && this.config.jwtToken) {
          console.log('Token expired, re-exchanging JWT token...');
          const tokenData = await this.exchangeJwtForAccessToken(this.config.jwtToken);
          this.config.accessToken = tokenData.access_token;
          if (tokenData.refresh_token) {
            this.config.refreshToken = tokenData.refresh_token;
          }
          
          // Retry the request with new token
          const retryResponse = await this.makeApiCall(faxPath);
          if (!retryResponse.ok) {
            const retryErrorText = await retryResponse.text();
            throw new Error(`RingCentral API error: ${retryResponse.status} ${retryResponse.statusText} - ${retryErrorText}`);
          }
          const faxData = await retryResponse.json();
          return faxData;
        }
        
        throw new Error(`RingCentral API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const faxData = await response.json();
      return faxData;
    } catch (error) {
      console.error('Error fetching fax by ID:', error);
      throw error;
    }
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async downloadFaxDocument(attachmentUri: string, retries: number = 3): Promise<Buffer> {
    try {
      if (!this.config.accessToken) {
        throw new Error(`RingCentral access token is required for account "${this.account}". Check ${this.account === 'lhc' ? 'RINGCENTRAL_LHC_' : 'RINGCENTRAL_BI_'}JWT_TOKEN in .env.local.`);
      }

      // Extract the path from the full URI
      // Handle both full URLs and relative paths
      let documentPath: string;
      if (attachmentUri.startsWith('http://') || attachmentUri.startsWith('https://')) {
        // Full URL - extract the path
        const url = new URL(attachmentUri);
        documentPath = url.pathname + url.search;
      } else {
        // Already a path
        documentPath = attachmentUri;
      }
      
      for (let attempt = 0; attempt < retries; attempt++) {
        const response = await this.makeApiCall(documentPath);

        if (response.ok) {
          const arrayBuffer = await response.arrayBuffer();
          return Buffer.from(arrayBuffer);
        }

        // Handle rate limiting (429)
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          const waitTime = retryAfter 
            ? parseInt(retryAfter, 10) * 1000 
            : Math.pow(2, attempt) * 1000; // Exponential backoff: 1s, 2s, 4s
          
          if (attempt < retries - 1) {
            console.log(`Rate limited (429). Waiting ${waitTime}ms before retry ${attempt + 1}/${retries}...`);
            await this.sleep(waitTime);
            continue;
          } else {
            throw new Error(`Failed to download document: 429 Too Many Requests (exceeded ${retries} retries)`);
          }
        }

        // For other errors, throw immediately
        if (!response.ok) {
          const errorText = await response.text().catch(() => '');
          throw new Error(`Failed to download document: ${response.status} ${response.statusText}${errorText ? ' - ' + errorText : ''}`);
        }
      }

      throw new Error('Failed to download document after retries');
    } catch (error) {
      console.error('Error downloading fax document:', error);
      throw error;
    }
  }

  async updateReadStatus(faxUri: string, readStatus: 'Read' | 'Unread' = 'Read'): Promise<void> {
    try {
      // Ensure we're authenticated
      await this.authenticate();
      
      if (!this.config.accessToken) {
        throw new Error(`RingCentral access token is required for account "${this.account}". Check ${this.account === 'lhc' ? 'RINGCENTRAL_LHC_' : 'RINGCENTRAL_BI_'}JWT_TOKEN in .env.local.`);
      }

      // Extract the path from the full URI
      let faxPath: string;
      if (faxUri.startsWith('http://') || faxUri.startsWith('https://')) {
        const url = new URL(faxUri);
        faxPath = url.pathname + url.search;
      } else {
        faxPath = faxUri;
      }

      // RingCentral API: PUT request to update read status
      const response = await this.makeApiCall(faxPath, {
        method: 'PUT',
        body: JSON.stringify({
          readStatus: readStatus,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        
        // If we get 401, try to re-authenticate and retry once
        if (response.status === 401 && this.config.jwtToken) {
          console.log('Token expired, re-exchanging JWT token...');
          const tokenData = await this.exchangeJwtForAccessToken(this.config.jwtToken);
          this.config.accessToken = tokenData.access_token;
          if (tokenData.refresh_token) {
            this.config.refreshToken = tokenData.refresh_token;
          }
          
          // Retry the request with new token
          const retryResponse = await this.makeApiCall(faxPath, {
            method: 'PUT',
            body: JSON.stringify({
              readStatus: readStatus,
            }),
          });
          
          if (!retryResponse.ok) {
            const retryErrorText = await retryResponse.text();
            throw new Error(`RingCentral API error: ${retryResponse.status} ${retryResponse.statusText} - ${retryErrorText}`);
          }
          
          return;
        }
        
        throw new Error(`RingCentral API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      // Success - read status updated
      return;
    } catch (error) {
      console.error('Error updating read status:', error);
      throw error;
    }
  }
}

export default RingCentralService;
export type { FaxMessage };

