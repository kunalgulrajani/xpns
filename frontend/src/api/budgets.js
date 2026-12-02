import api from './client';

export const getBudget = async ({ month, year } = {}) => {
  const params = new URLSearchParams();
  if (month) params.append('month', month);
  if (year) params.append('year', year);
  const response = await api.get(`/budgets?${params.toString()}`);
  return response.data;
};

export const upsertBudget = async (data) => {
  const response = await api.put('/budgets', data);
  return response.data;
};

export const deleteBudget = async (id) => {
  const response = await api.delete(`/budgets/${id}`);
  return response.data;
};
