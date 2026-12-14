import api, { compact } from './api'

// `columns` must be sent as repeated params (columns=a&columns=b), not columns[]=a.
const repeatParams = { indexes: null }

export const datasetsService = {
  list: (params) => api.get('/datasets', { params: compact(params) }).then((r) => r.data),

  get: (id) => api.get(`/datasets/${id}`).then((r) => r.data),

  upload: (file, onProgress) => {
    const form = new FormData()
    form.append('file', file)
    return api
      .post('/datasets/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 0,
        onUploadProgress: (e) => {
          if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100))
        },
      })
      .then((r) => r.data)
  },

  remove: (id) => api.delete(`/datasets/${id}`).then(() => true),

  downloadUrl: (id) => `/api/datasets/${id}/download`,

  preview: (id, params) =>
    api.get(`/datasets/${id}/preview`, { params: compact(params), paramsSerializer: repeatParams }).then((r) => r.data),

  runProfile: (id) => api.post(`/datasets/${id}/profile`).then((r) => r.data),

  /** Latest stored profile, or null when the dataset was never profiled (404). */
  getProfile: (id) =>
    api
      .get(`/datasets/${id}/profile`)
      .then((r) => r.data)
      .catch((err) => {
        if (err.status === 404) return null
        throw err
      }),

  clean: (id, body) => api.post(`/datasets/${id}/clean`, body).then((r) => r.data),

  cleaningHistory: (id) => api.get(`/datasets/${id}/cleaning-history`).then((r) => r.data),
}

export default datasetsService
