import api from './api'

export const analyticsService = {
  run: (datasetId, payload) => api.post(`/datasets/${datasetId}/analytics`, payload).then((r) => r.data),
}

export default analyticsService
