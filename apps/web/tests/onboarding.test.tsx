import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingPage from '@/app/onboarding/page';

const mockReplace = vi.fn();
const mockPush = vi.fn();
const mockToast = vi.fn();
const mockRefreshUser = vi.fn();

const mockRouter = { replace: mockReplace, push: mockPush };
vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    user: { id: 'u1', firstName: 'Kiran', role: 'USER', onboardingCompleted: false },
    loading: false,
    refreshUser: mockRefreshUser,
  }),
}));

vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

const apiFetchMock = vi.fn();
vi.mock('@/services/api-client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiError: class ApiError extends Error {
    statusCode: number;
    constructor(message: string, statusCode: number) {
      super(message);
      this.statusCode = statusCode;
    }
  },
}));

describe('OnboardingPage Institution Dropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows explicit loading state while fetching institutions', () => {
    apiFetchMock.mockReturnValue(new Promise(() => {}));
    render(<OnboardingPage />);
    const select = screen.getByLabelText(/Institution/i) as HTMLSelectElement;
    expect(select).toBeDisabled();
    expect(select).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Loading institutions...')).toBeInTheDocument();
  });

  it('displays error alert on API failure instead of silent empty dropdown and retries cleanly', async () => {
    apiFetchMock.mockRejectedValueOnce(new Error('Database connection unavailable'));
    apiFetchMock.mockResolvedValueOnce([
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'EcoTrack Community Network',
        city: 'Bengaluru',
        departments: [{ id: 'd1', name: 'General Community', code: 'GEN' }],
      },
    ]);

    render(<OnboardingPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Unable to load institutions/i);
    expect(screen.getByLabelText(/Institution/i)).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      const select = screen.getByLabelText(/Institution/i) as HTMLSelectElement;
      expect(select).not.toBeDisabled();
      expect(select.value).toBe('11111111-1111-4111-8111-111111111111');
    });
  });

  it('displays clear empty state when zero institutions exist', async () => {
    apiFetchMock.mockResolvedValueOnce([]);
    render(<OnboardingPage />);

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(/No active institutions are registered yet/i);
    expect(screen.getByLabelText(/Institution/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /Complete Setup/i })).toBeDisabled();
  });

  it('allows selecting institutions and updates department options dynamically', async () => {
    apiFetchMock.mockResolvedValueOnce([
      {
        id: 'inst-1',
        name: 'EcoTrack Community Network',
        city: 'Bengaluru',
        departments: [{ id: 'dept-1', name: 'General Community', code: 'GEN' }],
      },
      {
        id: 'inst-2',
        name: 'Green Valley Institute of Technology',
        city: 'Bengaluru',
        departments: [{ id: 'dept-2', name: 'Computer Science', code: 'CSE' }],
      },
    ]);

    render(<OnboardingPage />);

    const instSelect = (await screen.findByLabelText(/Institution/i)) as HTMLSelectElement;
    await waitFor(() => expect(instSelect.value).toBe('inst-1'));

    fireEvent.change(instSelect, { target: { value: 'inst-2' } });
    expect(instSelect.value).toBe('inst-2');

    const deptSelect = screen.getByLabelText(/Department/i) as HTMLSelectElement;
    expect(deptSelect.value).toBe('dept-2');
  });
});
