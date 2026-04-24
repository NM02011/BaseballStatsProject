/**
 * ENCAPSULATION: The base URL, default headers, and fetch logic are all private.
 * No other class in the project ever constructs a URL or calls fetch directly —
 * all HTTP concerns are sealed inside this class.
 */
export class MlbApiClient {
  private readonly baseUrl = 'https://statsapi.mlb.com/api/v1';

  async get(endpoint: string, params?: Record<string, string>): Promise<unknown> {
    const url = new URL(`${this.baseUrl}${endpoint}`);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, value);
      }
    }

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(
        `MLB API ${response.status} ${response.statusText} — ${url.toString()}`,
      );
    }

    return response.json();
  }
}
