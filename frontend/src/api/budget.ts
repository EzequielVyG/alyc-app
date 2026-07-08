import api from './client'

export const getIncome = () => api.get('/budget/income').then(r => r.data)
export const addIncome = (item: { concepto: string; monto: number; moneda?: string; frecuencia?: string }) =>
  api.post('/budget/income', item).then(r => r.data)
export const deleteIncome = (id: number) => api.delete(`/budget/income/${id}`).then(r => r.data)

export const getExpenses = (mes?: string) =>
  api.get('/budget/expenses', { params: mes ? { mes } : {} }).then(r => r.data)
export const addExpense = (item: {
  concepto: string; monto: number; categoria: string; tipo: string;
  moneda?: string; mes?: string; nota?: string
}) => api.post('/budget/expenses', item).then(r => r.data)
export const togglePagado = (id: number, pagado: boolean) =>
  api.patch(`/budget/expenses/${id}`, { pagado: pagado ? 1 : 0 }).then(r => r.data)
export const deleteExpense = (id: number) => api.delete(`/budget/expenses/${id}`).then(r => r.data)

export const getSummary = (mes?: string) =>
  api.get('/budget/summary', { params: mes ? { mes } : {} }).then(r => r.data)

export const getAnnualSummary = (year?: string) =>
  api.get('/budget/summary/annual', { params: year ? { year } : {} }).then(r => r.data)
