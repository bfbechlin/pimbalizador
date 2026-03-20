export interface GaConfig {
  measurementId: string;
  apiSecret: string;
  debug: boolean;
}

export function buildPayload(
  clientId: string,
  sessionId: number,
  eventName: string,
  params: Record<string, unknown>
): { client_id: string; events: { name: string; params: Record<string, unknown> }[] } {
  return {
    client_id: clientId,
    events: [{
      name: eventName,
      params: {
        session_id: String(sessionId),
        engagement_time_msec: 100,
        ...params,
      },
    }],
  };
}

export function sendEvent(
  config: GaConfig,
  clientId: string,
  sessionId: number,
  eventName: string,
  params: Record<string, unknown>
): void {
  const base = 'https://www.google-analytics.com';
  const path = config.debug ? '/debug/mp/collect' : '/mp/collect';
  const url = `${base}${path}?measurement_id=${config.measurementId}&api_secret=${config.apiSecret}`;
  fetch(url, {
    method: 'POST',
    body: JSON.stringify(buildPayload(clientId, sessionId, eventName, params)),
  }).catch((err) => {
    if (config.debug) console.error('[GA4]', err);
  });
}
