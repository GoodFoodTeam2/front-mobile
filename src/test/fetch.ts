import { vi } from 'vitest';
type Reply = { status?: number; body?: unknown };

export function reply({ status = 200, body }: Reply = {}): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => (body === undefined ? Promise.reject(new SyntaxError('Unexpected end of JSON')) : Promise.resolve(body)),
  } as Response;
}

export function mockFetch(...replies: (Reply | Error)[]) {
  const fetchMock = vi.fn();
  for (const next of replies) {
    if (next instanceof Error) fetchMock.mockRejectedValueOnce(next);
    else fetchMock.mockResolvedValueOnce(reply(next));
  }
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}
