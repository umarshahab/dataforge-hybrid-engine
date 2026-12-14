import axios from 'axios'

/** Error thrown by every service call; `message` is always human readable. */
export class ApiError extends Error {
  constructor(message, { status = null, code = null, details = null, cause = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.cause = cause
  }
}

function formatDetails(details) {
  if (!Array.isArray(details) || details.length === 0) return ''
  const parts = details
    .map((d) => {
      if (!d || typeof d !== 'object') return String(d)
      const loc = Array.isArray(d.loc) ? d.loc.filter((x) => x !== 'query' && x !== 'body').join('.') : d.loc
      return loc ? `${loc}: ${d.message}` : d.message
    })
    .filter(Boolean)
  return parts.length ? ` (${parts.join('; ')})` : ''
}

/** Convert an axios error into an ApiError with a readable message. */
export function toApiError(err) {
  if (err instanceof ApiError) return err
  if (axios.isCancel(err)) return err
  const res = err?.response
  const body = res?.data
  if (body && typeof body === 'object' && body.error && typeof body.error === 'object') {
    const { code, message, details } = body.error
    return new ApiError(`${message || 'Request failed'}${code === 'request_invalid' ? formatDetails(details) : ''}`, {
      status: res.status,
      code,
      details,
      cause: err,
    })
  }
  if (res) {
    return new ApiError(`Request failed with status ${res.status}${res.statusText ? ` (${res.statusText})` : ''}.`, {
      status: res.status,
      cause: err,
    })
  }
  if (err?.code === 'ECONNABORTED') {
    return new ApiError('The request timed out. The server took too long to respond.', { cause: err })
  }
  return new ApiError('Cannot reach the DataForge API. Is the backend running on port 8000?', { cause: err })
}

export const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
  headers: { Accept: 'application/json' },
})

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(toApiError(error)),
)

/** Drop undefined / null / empty-string values so they are not sent as query params. */
export function compact(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)),
  )
}

export default api
