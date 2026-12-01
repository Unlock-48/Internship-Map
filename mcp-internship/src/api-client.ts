const REQUEST_TIMEOUT_MS = 8_000;

export class InternshipApiClient {
  private readonly baseUrl: URL;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(
    baseUrl = process.env.INTERNSHIP_API_URL,
    apiKey = process.env.INTERNSHIP_INTERNAL_API_KEY,
    fetcher: typeof fetch = fetch
  ) {
    if (!baseUrl) throw new Error("INTERNSHIP_API_URL is required");
    if (!apiKey) throw new Error("INTERNSHIP_INTERNAL_API_KEY is required");
    this.baseUrl = new URL(baseUrl);
    if (!["http:", "https:"].includes(this.baseUrl.protocol) || this.baseUrl.username || this.baseUrl.password) {
      throw new Error("INTERNSHIP_API_URL must be an http or https URL without credentials");
    }
    this.apiKey = apiKey;
    this.fetcher = fetcher;
  }

  async searchCompanies(query: string): Promise<unknown> {
    const url = new URL("/api/internal/companies", this.baseUrl);
    url.searchParams.set("q", query);
    return this.request(url, { method: "GET" });
  }

  async addCompany(company: AddCompanyPayload): Promise<unknown> {
    const url = new URL("/api/internal/companies", this.baseUrl);
    return this.request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(company)
    });
  }

  private async request(url: URL, init: RequestInit): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await this.fetcher(url, {
        ...init,
        headers: { ...init.headers, "x-api-key": this.apiKey },
        signal: controller.signal
      });
      const body = await response.json().catch(() => null) as unknown;
      if (!response.ok) {
        const detail = typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
          ? body.error
          : `HTTP ${response.status}`;
        throw new Error(`Internship API request failed (${response.status}): ${detail}`);
      }
      return body;
    } catch (error) {
      if (controller.signal.aborted) throw new Error("Internship API request timed out after 8 seconds");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

type AddCompanyPayload = {
  name: string;
  website: string;
  location?: string;
  roles: string[];
  notes?: string;
};
