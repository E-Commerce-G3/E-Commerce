import { environment } from '../../environments/environment';

type Filters = Readonly<Record<string, string | undefined>>;
type RecordType = 'booking' | 'event';
type StoredRecord<T> = T & { recordType: RecordType };

export class BookingEventsClient<T extends object> {
  constructor(private readonly recordType: RecordType) {}

  async list(filters: Filters = {}): Promise<T[]> {
    const url = this.endpoint();
    const query: Filters = { ...filters, recordType: this.recordType };
    const entries = Object.entries(query).filter((entry): entry is [string, string] => {
      const value = entry[1];
      if (value !== undefined && !value.trim()) {
        throw new Error(`Provide a valid ${entry[0]} to filter ${this.recordType}.`);
      }
      return value !== undefined;
    });
    for (const [field, value] of entries) {
      url.searchParams.set(field, value);
    }

    const response = await this.request(url, { cache: 'no-store' });
    if (response.status === 404) {
      return [];
    }
    this.checkResponse(response);
    const records = (await response.json()) as StoredRecord<T>[];
    if (!Array.isArray(records)) {
      throw new Error(`The ${this.recordType} API did not return a list.`);
    }

    return records.filter((record) =>
      entries.every(([field, value]) => (record as Record<string, unknown>)[field] === value),
    );
  }

  async find(id: string): Promise<T | null> {
    const response = await this.request(this.endpoint(id));
    if (response.status === 404) {
      return null;
    }
    this.checkResponse(response);
    const record = (await response.json()) as StoredRecord<T>;
    return record.recordType === this.recordType ? record : null;
  }

  async write(method: 'POST' | 'PUT', data: object, id?: string): Promise<T> {
    if (method === 'PUT') {
      await this.checkRecordType(id);
    }

    const response = await this.request(this.endpoint(id), {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, recordType: this.recordType }),
    });
    this.checkResponse(response);
    const record = (await response.json()) as StoredRecord<T>;
    if (record.recordType !== this.recordType) {
      throw new Error(`MockAPI returned a record of the wrong type for ${this.recordType}.`);
    }
    return record;
  }

  async remove(id: string): Promise<void> {
    await this.checkRecordType(id);
    const response = await this.request(this.endpoint(id), { method: 'DELETE' });
    this.checkResponse(response);
  }

  private async checkRecordType(id: string | undefined): Promise<void> {
    if (id === undefined || !(await this.find(id))) {
      throw new Error(`No ${this.recordType} matches the supplied ID.`);
    }
  }

  private endpoint(id?: string): URL {
    const baseUrl = environment.api.events.trim().replace(/\/+$/, '');
    if (!baseUrl) {
      throw new Error('The Booking & Events MockAPI URL has not been configured.');
    }
    if (id !== undefined && !id.trim()) {
      throw new Error(`Provide a valid ID for ${this.recordType}.`);
    }
    const endpoint = `${baseUrl}/booking-events`;
    return new URL(id === undefined ? endpoint : `${endpoint}/${encodeURIComponent(id)}`);
  }

  private async request(url: URL, options?: RequestInit): Promise<Response> {
    try {
      return await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
    } catch {
      // Timeouts and network errors otherwise surface as raw browser text ("signal timed out").
      // A slow write may still have been saved, so the user is asked to check before retrying.
      throw new Error(options?.method && options.method !== 'GET'
        ? `The ${this.recordType} service did not answer in time. Check your ${this.recordType}s before trying again.`
        : `The ${this.recordType} service did not answer in time. Try again.`);
    }
  }

  private checkResponse(response: Response): void {
    if (!response.ok) {
      throw new Error(`The ${this.recordType} API request failed (HTTP ${response.status}).`);
    }
  }
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
