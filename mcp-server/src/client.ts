type Query = Record<string, string | number | boolean | undefined>;

export type ApiRequest = {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    query?: Query;
    body?: unknown;
};

export class FutureTrackerApiError extends Error {
    constructor(
        readonly status: number,
        readonly response: unknown,
    ) {
        super(`FutureTracker API returned HTTP ${status}: ${typeof response === 'string' ? response : JSON.stringify(response)}`);
        this.name = 'FutureTrackerApiError';
    }
}

export class FutureTrackerClient {
    private readonly baseUrl: string;
    private readonly apiKey?: string;

    constructor({ baseUrl, apiKey }: { baseUrl?: string; apiKey?: string } = {}) {
        this.baseUrl = (baseUrl ?? (process.env.FUTURESTACK_API_URL || 'http://localhost:3001/api/v1')).replace(/\/+$/, '');
        this.apiKey = apiKey ?? process.env.FUTURESTACK_API_KEY;
    }

    async request(path: string, { method = 'GET', query, body }: ApiRequest = {}): Promise<unknown> {
        if (!this.apiKey) throw new Error('Missing FutureTracker API key. Set FUTURESTACK_API_KEY or supply a key in the MCP HTTP request.');

        const url = new URL(this.baseUrl + path);
        for (const [key, value] of Object.entries(query ?? {})) {
            if (value !== undefined) url.searchParams.set(key, String(value));
        }

        const response = await fetch(url, {
            method,
            headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
            redirect: 'error',
            signal: AbortSignal.timeout(60_000),
        });
        const text = await response.text();
        let data: unknown = text || null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                // Non-JSON responses still carry useful status and text.
            }
        }
        if (!response.ok) throw new FutureTrackerApiError(response.status, data ?? response.statusText);
        return data;
    }
}
