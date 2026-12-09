import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingEventsClient } from './booking-events-client';

// Regression (final audit, 2026-12-09): a MockAPI timeout showed the raw browser text "signal timed out".
describe('booking events client network errors', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('explains a timed-out write and asks the user to check before retrying', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('signal timed out', 'TimeoutError')));
    const client = new BookingEventsClient<{ id: string }>('booking');
    await expect(client.write('POST', { status: 'pending' })).rejects.toThrow(
      'The booking service did not answer in time. Check your bookings before trying again.',
    );
  });

  it('asks the user to retry a timed-out read', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const client = new BookingEventsClient<{ id: string }>('event');
    await expect(client.list()).rejects.toThrow('The event service did not answer in time. Try again.');
  });
});
