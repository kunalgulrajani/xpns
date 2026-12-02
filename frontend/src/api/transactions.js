import api from './client';

const buildFilterParams = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.type) params.append('type', filters.type);
  if (filters.category) params.append('category', filters.category);
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.page) params.append('page', filters.page);
  if (filters.limit) params.append('limit', filters.limit);
  return params;
};

export const getTransactions = async (filters = {}) => {
  const params = buildFilterParams(filters);
  const response = await api.get(`/transactions?${params.toString()}`);
  return response.data;
};

export const exportTransactionsCsv = async (filters = {}) => {
  const params = buildFilterParams({
    type: filters.type,
    category: filters.category,
    startDate: filters.startDate,
    endDate: filters.endDate,
  });
  const response = await api.get(`/transactions/export?${params.toString()}`, {
    responseType: 'blob',
  });
  return response.data;
};

export const createTransaction = async (data) => {
  const response = await api.post('/transactions', data);
  return response.data;
};

export const updateTransaction = async (id, data) => {
  const response = await api.put(`/transactions/${id}`, data);
  return response.data;
};

export const deleteTransaction = async (id) => {
  const response = await api.delete(`/transactions/${id}`);
  return response.data;
};
