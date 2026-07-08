import api from './client'

export const getDollars = () => api.get('/market/dollars').then(r => r.data)
export const getCedears = () => api.get('/market/cedears').then(r => r.data)
export const getCedearsRava = () => api.get('/market/cedears/rava').then(r => r.data)
export const getCedearsYahoo = () => api.get('/market/cedears/yahoo').then(r => r.data)
export const getEquities = () => api.get('/market/equities').then(r => r.data)
export const getIndices = () => api.get('/market/indices').then(r => r.data)
export const getUnderlying = (ticker: string) =>
  api.get(`/market/underlying/${ticker}`).then(r => r.data)
