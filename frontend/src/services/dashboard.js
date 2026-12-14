import api from './api'

export const dashboardService = {
  summary: () => api.get('/dashboard/summary').then((r) => r.data),
  activity: () => api.get('/dashboard/activity').then((r) => r.data),
}

export default dashboardService
