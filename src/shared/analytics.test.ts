import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildPayload, sendEvent } from './analytics';

const mockFetch = vi.fn(() => Promise.resolve({ status: 204 }));
vi.stubGlobal('fetch', mockFetch);

const config = { measurementId: 'G-TEST123', apiSecret: 'test-secret', debug: false };

describe('buildPayload', () => {
  it('includes client_id matching input', () => {
    const payload = buildPayload('my-client-id', 1711000000000, 'pimb_test', {});
    expect(payload.client_id).toBe('my-client-id');
  });

  it('returns events array with single event matching eventName', () => {
    const payload = buildPayload('uuid', 1711000000000, 'pimb_test', {});
    expect(payload.events).toHaveLength(1);
    expect(payload.events[0].name).toBe('pimb_test');
  });

  it('session_id in params is String(sessionId)', () => {
    const payload = buildPayload('uuid', 1711000000000, 'pimb_test', {});
    expect(payload.events[0].params.session_id).toBe('1711000000000');
    expect(typeof payload.events[0].params.session_id).toBe('string');
  });

  it('engagement_time_msec is defined', () => {
    const payload = buildPayload('uuid', 1711000000000, 'pimb_test', {});
    expect(payload.events[0].params.engagement_time_msec).toBeDefined();
    expect(typeof payload.events[0].params.engagement_time_msec).toBe('number');
  });

  it('custom params are spread into event params', () => {
    const payload = buildPayload('uuid', 1711000000000, 'pimb_test', {
      custom_key: 'custom_value',
    });
    expect(payload.events[0].params.custom_key).toBe('custom_value');
  });
});

describe('sendEvent', () => {
  beforeEach(() => mockFetch.mockClear());

  it('POSTs to /mp/collect when debug=false', () => {
    sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {});
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/mp/collect'),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('does not include debug_mode when debug=false', () => {
    sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {});
    const body = JSON.parse((mockFetch.mock.calls[0][1] as RequestInit).body as string);
    expect(body.events[0].params.debug_mode).toBeUndefined();
  });

  it('includes debug_mode: 1 in event params when debug=true', () => {
    sendEvent({ ...config, debug: true }, 'uuid', 1711000000000, 'pimb_test', {});
    const body = JSON.parse((mockFetch.mock.calls[0][1] as RequestInit).body as string);
    expect(body.events[0].params.debug_mode).toBe(1);
  });

  it('still POSTs to /mp/collect when debug=true', () => {
    sendEvent({ ...config, debug: true }, 'uuid', 1711000000000, 'pimb_test', {});
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/mp/collect'),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('URL contains measurement_id and api_secret as query params', () => {
    sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {});
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('measurement_id=G-TEST123');
    expect(url).toContain('api_secret=test-secret');
  });

  it('body is JSON of buildPayload result', () => {
    sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {});
    const options = mockFetch.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(options.body as string);
    expect(body.client_id).toBe('uuid');
    expect(body.events[0].name).toBe('pimb_test');
  });

  it('does not throw when fetch rejects', async () => {
    mockFetch.mockRejectedValueOnce(new Error('network'));
    expect(() => sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {})).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
  });

  it('calls console.error when debug=true AND fetch rejects', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch.mockRejectedValueOnce(new Error('network'));
    sendEvent({ ...config, debug: true }, 'uuid', 1711000000000, 'pimb_test', {});
    await new Promise((r) => setTimeout(r, 0));
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('does not call console.error when debug=false AND fetch rejects', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch.mockRejectedValueOnce(new Error('network'));
    sendEvent({ ...config, debug: false }, 'uuid', 1711000000000, 'pimb_test', {});
    await new Promise((r) => setTimeout(r, 0));
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
