import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Categories from '../pages/Categories';
import * as catApi from '../api/categories';

const mockCategories = [
  { _id: 'c1', name: 'Food & Dining', type: 'expense', isDefault: true },
  { _id: 'c2', name: 'Salary', type: 'income', isDefault: true },
  { _id: 'c3', name: 'Gym', type: 'expense', isDefault: false },
];

const renderCategories = () => {
  return render(
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Categories />
    </BrowserRouter>
  );
};

describe('Categories Page Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(catApi, 'getCategories').mockResolvedValue({
      success: true,
      categories: mockCategories,
    });
  });

  it('renders default and custom categories and protects defaults from deletion', async () => {
    renderCategories();

    expect(screen.getByRole('heading', { name: /categories/i })).toBeInTheDocument();
    expect(await screen.findByText('Food & Dining')).toBeInTheDocument();
    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.getByText('Gym')).toBeInTheDocument();

    // Only the 1 custom category ('Gym') should have a Delete button
    const deleteButtons = screen.getAllByRole('button', { name: /^delete$/i });
    expect(deleteButtons).toHaveLength(1);
    expect(screen.getAllByText(/system default/i)).toHaveLength(2);
    expect(screen.getByText(/👤 custom/i)).toBeInTheDocument();
  });

  it('filters categories across All, Expenses, and Income tabs', async () => {
    renderCategories();

    await screen.findByText('Food & Dining');

    fireEvent.click(screen.getByRole('button', { name: /expenses \(2\)/i }));
    expect(screen.getByText('Food & Dining')).toBeInTheDocument();
    expect(screen.getByText('Gym')).toBeInTheDocument();
    expect(screen.queryByText('Salary')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /income \(1\)/i }));
    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.queryByText('Food & Dining')).not.toBeInTheDocument();
  });

  it('creates a new custom category and displays success feedback', async () => {
    const createSpy = vi.spyOn(catApi, 'createCategory').mockResolvedValue({
      success: true,
      category: { _id: 'c4', name: 'Pet Care', type: 'expense', isDefault: false },
    });

    renderCategories();
    await screen.findByText('Food & Dining');

    fireEvent.change(screen.getByLabelText(/category name/i), {
      target: { value: 'Pet Care' },
    });
    fireEvent.click(screen.getByRole('button', { name: /\+ create category/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({ name: 'Pet Care', type: 'expense' });
    });
    expect(await screen.findByText('Pet Care')).toBeInTheDocument();
    expect(screen.getByText(/custom category "Pet Care" created/i)).toBeInTheDocument();
  });

  it('deletes a custom category after confirmation', async () => {
    const deleteSpy = vi.spyOn(catApi, 'deleteCategory').mockResolvedValue({ success: true });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    renderCategories();
    await screen.findByText('Gym');

    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('c3');
    });
    expect(screen.queryByText('Gym')).not.toBeInTheDocument();
  });

  it('displays server error when creating a duplicate category', async () => {
    vi.spyOn(catApi, 'createCategory').mockRejectedValue({
      response: { data: { message: 'Category already exists' } },
    });

    renderCategories();
    await screen.findByText('Food & Dining');

    fireEvent.change(screen.getByLabelText(/category name/i), {
      target: { value: 'Gym' },
    });
    fireEvent.click(screen.getByRole('button', { name: /\+ create category/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/category already exists/i);
  });
});
