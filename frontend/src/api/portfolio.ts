import api from './client'

export const getPositions = () => api.get('/portfolio/').then(r => r.data)

export const addPosition = (pos: {
  ticker: string
  quantity: number
  buy_price: number
  buy_date: string
  asset_type?: string
  notes?: string
}) => api.post('/portfolio/', pos).then(r => r.data)

export const deletePosition = (id: number) =>
  api.delete(`/portfolio/${id}`).then(r => r.data)
