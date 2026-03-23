export interface GaConfig {
  measurementId: string;
  apiSecret: string;
  debug: boolean;
}

export function buildPayload(
  clientId: string,
  sessionId: number,
  eventName: string,
  params: Record<string, unknown>,
  debug = false,
): { client_id: string; events: { name: string; params: Record<string, unknown> }[] } {
  return {
    client_id: clientId,
    events: [
      {
        name: eventName,
        params: {
          session_id: String(sessionId),
          engagement_time_msec: 100,
          ...(debug ? { debug_mode: 1 } : {}),
          ...params,
        },
      },
    ],
  };
}

export function sendEvent(
  config: GaConfig,
  clientId: string,
  sessionId: number,
  eventName: string,
  params: Record<string, unknown>,
): void {
  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${config.measurementId}&api_secret=${config.apiSecret}`;
  fetch(url, {
    method: 'POST',
    body: JSON.stringify(buildPayload(clientId, sessionId, eventName, params, config.debug)),
  }).catch((err) => {
    if (config.debug) console.error('[GA4]', err);
  });
}
