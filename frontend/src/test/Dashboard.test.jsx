import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Dashboard from '../pages/Dashboard';
import { CurrencyProvider } from '../context/CurrencyContext';
import * as dashApi from '../api/dashboard';
import * as catApi from '../api/categories';
import * as budgetApi from '../api/budgets';

vi.mock('recharts', async () => {
  const original = await vi.importActual('recharts');
  return {
    ...original,
    ResponsiveContainer: ({ children }) => (
      <div data-testid="responsive-container" style={{ width: 400, height: 300 }}>
        {children}
      </div>
    ),
  };
});

const mockSummaryData = {
  totalIncome: 5000,
  totalExpense: 2000,
  balance: 3000,
  categoryExpenses: [
    {
      categoryId: 'cat1',
      categoryName: 'Housing & Rent',
      amount: 1500,
      count: 1,
      percentage: 75,
    },
    {
      categoryId: 'cat2',
      categoryName: 'Food & Dining',
      amount: 500,
      count: 3,
      percentage: 25,
    },
  ],
  recentTransactions: [
    {
      _id: 'txn1',
      type: 'expense',
      amount: 500,
      category: { name: 'Food & Dining' },
      date: '2026-10-18T10:00:00.000Z',
      note: 'Grocery haul',
    },
  ],
};

const renderDashboard = () => {
  return render(
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CurrencyProvider>
        <Dashboard />
      </CurrencyProvider>
    </BrowserRouter>
  );
};

describe('Dashboard Page Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(catApi, 'getCategories').mockResolvedValue({
      success: true,
      categories: [
        { _id: 'cat1', name: 'Housing & Rent', type: 'expense' },
        { _id: 'cat2', name: 'Food & Dining', type: 'expense' },
      ],
    });
    vi.spyOn(dashApi, 'getDashboardSummary').mockResolvedValue({
      success: true,
      data: mockSummaryData,
    });
  });

  it('renders KPI metric summary cards with formatted amounts', async () => {
    renderDashboard();

    expect(screen.getByRole('heading', { name: /dashboard/i })).toBeInTheDocument();

    expect(await screen.findByText('Total Income')).toBeInTheDocument();
    expect(screen.getByText('+₹5,000.00')).toBeInTheDocument();

    expect(screen.getByText('Total Expenses')).toBeInTheDocument();
    expect(screen.getByText('-₹2,000.00')).toBeInTheDocument();

    expect(screen.getByText('Net Balance')).toBeInTheDocument();
    expect(screen.getByText('₹3,000.00')).toBeInTheDocument();
  });

  it('renders category breakdown list with percentages', async () => {
    renderDashboard();

    expect(await screen.findByText('Housing & Rent')).toBeInTheDocument();
    expect(screen.getByText('(75%)')).toBeInTheDocument();

    const foodElements = screen.getAllByText('Food & Dining');
    expect(foodElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('(25%)')).toBeInTheDocument();
  });

  it('renders period month and year selector controls', async () => {
    renderDashboard();

    expect(await screen.findByLabelText(/period:/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue(new Date().getFullYear().toString())).toBeInTheDocument();
  });

  it('renders Quick Add Transaction button', async () => {
    renderDashboard();

    const addBtn = await screen.findByRole('button', { name: /\+ add transaction/i });
    expect(addBtn).toBeInTheDocument();
  });

  it('renders overspending alert when budget is exceeded', async () => {
    vi.spyOn(dashApi, 'getDashboardSummary').mockResolvedValueOnce({
      success: true,
      data: {
        ...mockSummaryData,
        budgetStatus: {
          _id: 'b1',
          month: 12,
          year: 2026,
          limit: 1500,
          currency: 'INR',
          alertThreshold: 80,
          spent: 2000,
          remaining: -500,
          overAmount: 500,
          percentUsed: 133.3,
          isWarning: false,
          isOverspent: true,
          status: 'exceeded',
        },
      },
    });

    renderDashboard();

    expect(await screen.findByText(/overspending alert:/i)).toBeInTheDocument();
    expect(screen.getByText(/over by ₹500\.00/i)).toBeInTheDocument();
  });

  it('allows setting a monthly budget via modal', async () => {
    const upsertSpy = vi.spyOn(budgetApi, 'upsertBudget').mockResolvedValue({
      success: true,
      budget: { _id: 'b1', limit: 25000 },
    });

    renderDashboard();
    const setBudgetBtn = await screen.findByRole('button', { name: /set monthly budget/i });
    fireEvent.click(setBudgetBtn);

    const limitInput = screen.getByLabelText(/spending limit/i);
    fireEvent.change(limitInput, { target: { value: '25000' } });

    fireEvent.click(screen.getByRole('button', { name: /save budget/i }));

    await waitFor(() => {
      expect(upsertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 25000,
          currency: 'INR',
          alertThreshold: 80,
        })
      );
    });
  });

  it('renders mixed-currency breakdown banner and filters by currency (P02)', async () => {
    const summarySpy = vi.spyOn(dashApi, 'getDashboardSummary').mockResolvedValue({
      success: true,
      data: {
        ...mockSummaryData,
        hasMixedCurrencies: true,
        currencies: ['INR', 'USD'],
        currencyBreakdown: [
          { currency: 'INR', totalIncome: 5000, totalExpense: 2000, balance: 3000 },
          { currency: 'USD', totalIncome: 1000, totalExpense: 0, balance: 1000 },
        ],
      },
    });

    renderDashboard();

    expect(
      await screen.findByText(/mixed currencies in period \(INR, USD\)/i)
    ).toBeInTheDocument();

    const usdBtn = screen.getByRole('button', { name: /^USD$/i });
    fireEvent.click(usdBtn);

    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledWith(
        expect.objectContaining({ currency: 'USD' })
      );
    });
  });
});
