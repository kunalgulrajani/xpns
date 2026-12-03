import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Transactions from '../pages/Transactions';
import { CurrencyProvider } from '../context/CurrencyContext';
import * as txnApi from '../api/transactions';
import * as catApi from '../api/categories';

const mockCategories = [
  { _id: 'cat1', name: 'Food & Dining', type: 'expense', isDefault: true },
  { _id: 'cat2', name: 'Salary', type: 'income', isDefault: true },
];

const mockTransactions = [
  {
    _id: 'txn1',
    type: 'expense',
    amount: 45.5,
    category: { _id: 'cat1', name: 'Food & Dining' },
    date: '2026-10-15T12:00:00.000Z',
    note: 'Dinner with team',
  },
];

const renderTransactions = () => {
  return render(
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CurrencyProvider>
        <Transactions />
      </CurrencyProvider>
    </BrowserRouter>
  );
};

describe('Transactions Page Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.spyOn(catApi, 'getCategories').mockResolvedValue({
      success: true,
      categories: mockCategories,
    });
    vi.spyOn(txnApi, 'getTransactions').mockResolvedValue({
      success: true,
      transactions: mockTransactions,
      pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
    });
  });

  it('renders transactions page with table and filters using default INR currency', async () => {
    renderTransactions();

    expect(screen.getByRole('heading', { name: /transactions/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\+ add transaction/i })).toBeInTheDocument();

    expect(await screen.findByText('Food & Dining')).toBeInTheDocument();
    expect(screen.getByText('Dinner with team')).toBeInTheDocument();
    expect(screen.getByText('-₹45.50')).toBeInTheDocument();
  });

  it('opens modal when "+ Add Transaction" is clicked and allows closing', async () => {
    renderTransactions();

    const addBtn = screen.getByRole('button', { name: /\+ add transaction/i });
    fireEvent.click(addBtn);

    expect(screen.getByRole('heading', { name: /add transaction/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();

    const cancelBtn = screen.getByRole('button', { name: /cancel/i });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /add transaction/i })).not.toBeInTheDocument();
    });
  });

  it('submits a new transaction and triggers create API call', async () => {
    const createSpy = vi.spyOn(txnApi, 'createTransaction').mockResolvedValue({
      success: true,
      transaction: {
        _id: 'txn2',
        type: 'expense',
        amount: 25,
        category: 'cat1',
        date: '2026-10-18',
        note: 'Coffee and books',
      },
    });

    renderTransactions();

    await screen.findByText('Food & Dining');

    fireEvent.click(screen.getByRole('button', { name: /\+ add transaction/i }));

    const amountInput = screen.getByLabelText(/amount/i);
    fireEvent.change(amountInput, { target: { value: '25' } });

    const noteInput = screen.getByLabelText(/note/i);
    fireEvent.change(noteInput, { target: { value: 'Coffee and books' } });

    const saveBtn = screen.getByRole('button', { name: /save transaction/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 25,
          note: 'Coffee and books',
          type: 'expense',
        })
      );
    });
  });

  it('paginates when Next button is clicked', async () => {
    const getSpy = vi.spyOn(txnApi, 'getTransactions').mockResolvedValue({
      success: true,
      transactions: mockTransactions,
      pagination: { total: 15, page: 1, limit: 10, totalPages: 2 },
    });

    renderTransactions();

    await screen.findByText(/showing 1–10 of 15/i);
    expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 10 }));
    });
  });

  it('triggers CSV export when Export CSV button is clicked', async () => {
    const exportSpy = vi
      .spyOn(txnApi, 'exportTransactionsCsv')
      .mockResolvedValue(new Blob(['Date,Type\n2026-10-15,expense'], { type: 'text/csv' }));

    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    renderTransactions();
    await screen.findByText('Food & Dining');

    const exportBtn = screen.getByRole('button', { name: /export csv/i });
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalled();
    });
    clickSpy.mockRestore();
  });

  it('renders per-transaction currency symbols (P02) and catches reversed date filters', async () => {
    vi.spyOn(txnApi, 'getTransactions').mockResolvedValue({
      success: true,
      transactions: [
        ...mockTransactions,
        {
          _id: 'txn2',
          type: 'income',
          amount: 100,
          currency: 'USD',
          category: { _id: 'cat2', name: 'Salary' },
          date: '2026-10-16T12:00:00.000Z',
          note: 'USD consulting',
        },
      ],
      pagination: { total: 2, page: 1, limit: 10, totalPages: 1 },
    });

    renderTransactions();

    expect(await screen.findByText('-₹45.50')).toBeInTheDocument();
    expect(screen.getByText('+$100.00')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: '2026-10-20' } });
    fireEvent.change(screen.getByLabelText(/to date/i), { target: { value: '2026-10-10' } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /from date must be on or before to date/i
    );
  });
});
