import api, { compact } from './api'

export const jobsService = {
  list: (params) => api.get('/jobs', { params: compact(params) }).then((r) => r.data),
  get: (id) => api.get(`/jobs/${id}`).then((r) => r.data),
}

export default jobsService
