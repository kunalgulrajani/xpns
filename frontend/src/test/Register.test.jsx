import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import Register from '../pages/Register';
import * as authApi from '../api/auth';

const renderRegister = () => {
  return render(
    <MemoryRouter
      initialEntries={['/register']}
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<div>Dashboard Mock</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

describe('Register Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders registration form inputs and submit button', () => {
    renderRegister();

    expect(screen.getByRole('heading', { name: /create an account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^register$/i })).toBeInTheDocument();
  });

  it('shows validation error when passwords do not match', () => {
    const regSpy = vi.spyOn(authApi, 'registerUser');
    renderRegister();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Jane Doe' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'jane@test.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'password123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'different123' } });
    fireEvent.click(screen.getByRole('button', { name: /^register$/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);
    expect(regSpy).not.toHaveBeenCalled();
  });

  it('shows validation error when password is shorter than 6 characters', () => {
    const regSpy = vi.spyOn(authApi, 'registerUser');
    renderRegister();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Jane Doe' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'jane@test.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: '123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /^register$/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 6 characters/i);
    expect(regSpy).not.toHaveBeenCalled();
  });

  it('submits valid registration and navigates to dashboard', async () => {
    const regSpy = vi.spyOn(authApi, 'registerUser').mockResolvedValue({
      success: true,
      token: 'jwt-token',
      user: { id: 'u1', name: 'Jane Doe', email: 'jane@test.com' },
    });

    renderRegister();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Jane Doe' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'jane@test.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'password123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /^register$/i }));

    await waitFor(() => {
      expect(regSpy).toHaveBeenCalledWith('Jane Doe', 'jane@test.com', 'password123');
    });
    expect(await screen.findByText('Dashboard Mock')).toBeInTheDocument();
  });

  it('shows clear network error message when backend is unreachable', async () => {
    vi.spyOn(authApi, 'registerUser').mockRejectedValue(new Error('Network Error'));

    renderRegister();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Jane Doe' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'jane@test.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'password123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /^register$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot connect to backend server/i
    );
  });
});
