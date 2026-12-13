import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { formatWeight } from '@/lib/utils';

describe('EcoTrack Frontend UI & Utilities', () => {
  it('formats grams and kilograms accurately', () => {
    expect(formatWeight(450.5)).toBe('450.5 g');
    expect(formatWeight(1250)).toBe('1.25 kg');
  });

  it('renders Button loading state cleanly', () => {
    render(<Button loading>Saving</Button>);
    const btn = screen.getByRole('button', { name: /saving/i });
    expect(btn).toBeDisabled();
  });

  it('renders EmptyState title and description', () => {
    render(
      <EmptyState
        title="No consumption logs"
        description="Start logging plastic items today."
      />,
    );
    expect(screen.getByText('No consumption logs')).toBeInTheDocument();
    expect(screen.getByText('Start logging plastic items today.')).toBeInTheDocument();
  });
});
