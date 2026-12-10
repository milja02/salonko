export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface ApiConfig {
  baseUrl: string;
  email: string;
  password: string;
  fetch?: typeof fetch;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  price: number;
  active: boolean;
}

export interface Hairdresser {
  id: string;
  active: boolean;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  serviceIds: string[];
  workingHours: { weekday: number; startTime: string; endTime: string }[];
}

export interface Slot {
  time: string;
  startsAt: string;
  hairdresserIds: string[];
}

async function errorMessage(res: Response): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  return data.message ?? `HTTP ${res.status}`;
}

export class SalonkoApi {
  private cookie: string | null = null;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly config: ApiConfig) {
    this.fetchFn = config.fetch ?? fetch;
  }

  get<T>(path: string) {
    return this.request<T>('GET', path);
  }

  post<T>(path: string, body: unknown) {
    return this.request<T>('POST', path, body);
  }

  put<T>(path: string, body: unknown) {
    return this.request<T>('PUT', path, body);
  }

  private url(path: string) {
    return `${this.config.baseUrl.replace(/\/$/, '')}/api${path}`;
  }

  private async login() {
    const res = await this.fetchFn(this.url('/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: this.config.email, password: this.config.password }),
    });
    if (!res.ok) throw new ApiError(res.status, `Agent login failed: ${await errorMessage(res)}`);
    const token = res.headers
      .getSetCookie()
      .map((cookie) => cookie.split(';')[0])
      .find((cookie) => cookie.startsWith('token='));
    if (!token) throw new ApiError(500, 'The backend did not return the token cookie');
    this.cookie = token;
  }

  private async request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
    if (!this.cookie) await this.login();
    const headers: Record<string, string> = { Cookie: this.cookie! };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await this.fetchFn(this.url(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (res.status === 401 && retry) {
      this.cookie = null;
      return this.request<T>(method, path, body, false);
    }
    if (res.status === 204) return undefined as T;
    if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
    return (await res.json()) as T;
  }
}
