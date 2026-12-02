// Every call to the server goes through this file.

export class ApiError extends Error {
  /** `status` is the HTTP status, or 0 if the server couldn't be reached. */
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Browsers limit requests that outlive the page to 64 KB. A character can take
// up to 3 bytes, so this stays below the limit.
const MAX_KEEPALIVE_CHARS = 20_000;

async function request(method, path, data) {
  const body = data === undefined ? undefined : JSON.stringify(data);
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Boardnotes': '1' },
      body,
      // Lets a small save finish even if the tab is closing.
      keepalive: Boolean(body) && body.length < MAX_KEEPALIVE_CHARS,
    });
  } catch {
    throw new ApiError("Can't reach the app. Check that its window is still open.", 0);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(result.error ?? `The request failed (${response.status}).`, response.status);
  }
  return result;
}

export const api = {
  boards: {
    list: () => request('GET', '/boards'),
    get: (id) => request('GET', `/boards/${id}`),
    create: (fields) => request('POST', '/boards', fields),
    save: (id, fields) => request('PUT', `/boards/${id}`, fields),
    remove: (id) => request('DELETE', `/boards/${id}`),
    restore: (id) => request('POST', `/boards/${id}/restore`),
  },
  icons: {
    list: () => request('GET', '/icons'),
    create: (fields) => request('POST', '/icons', fields),
    remove: (id) => request('DELETE', `/icons/${id}`),
    restore: (id) => request('POST', `/icons/${id}/restore`),
  },
};
