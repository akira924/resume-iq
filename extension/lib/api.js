import { APP_URL } from './config.js'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

// Sent on every request; the server refuses any version other than its
// EXTENSION_VERSION (server/src/constants.js) with a 426 and a message to show.
const EXTENSION_VERSION = chrome.runtime.getManifest().version

// Mirrors client/src/api/client.js. Because the extension has host permission
// for APP_URL, Chrome attaches the app's cookies (credentials: 'include'),
// treats the request as same-site and skips CORS.
export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'X-Extension-Version': EXTENSION_VERSION }
  if (body) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(`${APP_URL}/api${path}`, {
      method,
      credentials: 'include',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(`Cannot reach ResumeIQ at ${APP_URL}`, 0, null)
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(data?.message || 'Request failed', res.status, data)
  }
  return data
}
