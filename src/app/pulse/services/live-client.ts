export interface LiveConfig {
  configured: boolean;
  token?: string;
  model?: string;
  error?: string;
}

export async function getLiveConfig(): Promise<LiveConfig> {
  const response = await fetch('/api/pulse/live');
  const config = await response.json().catch(() => ({}));

  return response.ok ? config : { configured: false, error: config.error || 'Failed to start live voice' };
}
