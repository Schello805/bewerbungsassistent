export const defaults = new Map([
  ['OpenAI', 'gpt-4.1-mini'],
  ['Anthropic', 'claude-3-5-haiku-latest'],
  ['Google Gemini', 'gemini-1.5-flash'],
  ['Mistral AI', 'mistral-small-latest'],
  ['OpenRouter', 'openai/gpt-4o-mini'],
  ['Llama lokal', process.env.OLLAMA_MODEL || 'llama3.1'],
]);

const endpoints = new Map([
  ['OpenAI', 'https://api.openai.com/v1/models'],
  ['Anthropic', 'https://api.anthropic.com/v1/models?limit=100'],
  ['Google Gemini', 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000'],
  ['Mistral AI', 'https://api.mistral.ai/v1/models'],
  ['OpenRouter', 'https://openrouter.ai/api/v1/models'],
  ['Llama lokal', (process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/generate').replace(/generate\/?$/, 'tags')],
]);

export async function listModels(provider, apiKey, request = fetch) {
  if (!endpoints.has(provider)) throw new Error('Unbekannter Anbieter.');
  const url = new URL(endpoints.get(provider));
  const headers = {};
  if (provider === 'Anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
  } else if (provider === 'Google Gemini') headers['x-goog-api-key'] = apiKey;
  else if (provider !== 'Llama lokal' && apiKey) headers.authorization = 'Bearer ' + apiKey;

  const models = new Map();
  const signal = AbortSignal.timeout(20000);
  const seen = new Set();
  while (true) {
    if (seen.has(url.href)) throw new Error('Modellliste unvollständig. Bitte erneut laden.');
    seen.add(url.href);
    const response = await request(url.href, { headers, signal, redirect: 'error' });
    if (!response.ok) throw new Error('Modellliste nicht verfügbar (HTTP ' + response.status + '). API-Key und Berechtigungen prüfen.');
    const page = await response.json();
    for (const item of page.data ?? page.models ?? []) {
      const id = (item.id || item.name || '').replace(/^models\//, '');
      if (!id) continue;
      const name = item.displayName || item.display_name || item.name || id;
      const supported = item.supportedGenerationMethods?.includes('generateContent')
        ?? item.capabilities?.completion_chat ?? item.architecture?.output_modalities?.includes('text');
      models.set(id, { id, name, supported });
    }
    if (provider === 'Google Gemini' && page.nextPageToken) url.searchParams.set('pageToken', page.nextPageToken);
    else if (provider === 'Anthropic' && page.has_more && page.last_id) url.searchParams.set('after_id', page.last_id);
    else break;
  }
  return [...models.values()].sort((first, second) => first.id.localeCompare(second.id));
}
