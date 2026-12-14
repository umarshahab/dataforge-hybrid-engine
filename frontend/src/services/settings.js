import api from './api'

export const settingsService = {
  get: () => api.get('/settings').then((r) => r.data),
  health: () => api.get('/health').then((r) => r.data),
}

export default settingsService
