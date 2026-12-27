import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import '../i18n';
import ConfirmButton from './ConfirmButton';

test('runs the action only after a second click', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton onConfirm={onConfirm}>Delete</ConfirmButton>);
    await userEvent.click(screen.getByRole('button'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).not.toHaveTextContent('Delete');
    await userEvent.click(screen.getByRole('button'));
    expect(onConfirm).toHaveBeenCalledOnce();
});

test('goes back to the first step when the user moves away', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton onConfirm={onConfirm}>Delete</ConfirmButton>);
    await userEvent.click(screen.getByRole('button'));
    await userEvent.tab();
    expect(screen.getByRole('button')).toHaveTextContent('Delete');
    expect(onConfirm).not.toHaveBeenCalled();
});
