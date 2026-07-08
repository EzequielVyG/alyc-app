import api from './client'

export const getAlycs = () => api.get('/alycs/').then(r => r.data)
export const getAlyc = (id: string) => api.get(`/alycs/${id}`).then(r => r.data)
export const compareCommissions = (instrument: string) =>
  api.get(`/alycs/compare/${instrument}`).then(r => r.data)
export const getAlycFci         = (id: string) => api.get(`/alycs/${id}/fci`).then(r => r.data)
export const getAlycComisiones  = (id: string) => api.get(`/alycs/${id}/comisiones`).then(r => r.data)
export const getAlycSanciones   = (id: string) => api.get(`/alycs/${id}/sanciones`).then(r => r.data)
