import { buyLink } from 'src/lib/people';

/**
 * The one door to PeopleSearch.im. It is the service's own tool endpoint, the same one its other apps use, so prices,
 * refunds and refusals are the service's. The workspace's API key is the account that pays.
 */
const ENDPOINT = 'https://peoplesearch.im/api/mcp';
const CLIENT = { name: 'peoplesearch-twenty', version: '1.0.1' };

export type Answer<T> = { data: T | null; refused: boolean; buyUrl?: string };

/** The service could not answer now. Nothing was charged, and the same call can be made again. */
export class Unavailable extends Error {}

/** The key is missing or no longer works, so every other lookup would fail the same way. */
export class NotConnected extends Error {}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const callTool = async <T>(name: string, args: Record<string, unknown>, timeoutMs = 90_000): Promise<Answer<T>> => {
  const key = process.env.PEOPLESEARCH_API_KEY?.trim();
  if (!key) throw new NotConnected('Add your PeopleSearch.im API key in Settings, Apps, PeopleSearch.im, Variables.');
  let response: Response | null = null;
  // One more try after a refusal for being too fast, and no more: what is left can be run again.
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, _meta: { 'io.modelcontextprotocol/clientInfo': CLIENT } } }),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null);
    if (response?.status !== 429 || attempt) break;
    await wait(Math.min(Number(response.headers.get('retry-after')) || 3, 10) * 1000);
  }
  if (response?.status === 401) throw new NotConnected('PeopleSearch.im does not accept this API key. Add a new one in Settings, Apps, PeopleSearch.im, Variables.');
  if (!response?.ok) throw new Unavailable('PeopleSearch.im is busy. Nothing was charged. Try again in a minute.');
  const body = (await response.json().catch(() => null)) as { result?: { structuredContent?: T; isError?: boolean; content?: { text?: string }[] } } | null;
  if (!body?.result) throw new Unavailable('PeopleSearch.im gave no answer. Nothing was charged. Try again in a minute.');
  return { data: body.result.structuredContent ?? null, refused: Boolean(body.result.isError), buyUrl: buyLink(body.result.content?.[0]?.text ?? '') };
};
