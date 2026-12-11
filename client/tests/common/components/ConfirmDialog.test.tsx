import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '@/common/components/ConfirmDialog';

const setup = (onConfirm = vi.fn().mockResolvedValue(undefined)) => {
  const onClose = vi.fn();
  render(
    <ConfirmDialog title="Delete event?" message="This cannot be undone." confirmLabel="Yes, delete" cancelLabel="Keep it" onConfirm={onConfirm} onClose={onClose} />,
  );
  return { onConfirm, onClose };
};

describe('ConfirmDialog', () => {
  it('shows the title and message in an accessible dialog', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Delete event?' })).toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();
  });

  it('runs the action and closes when confirmed', async () => {
    const { onConfirm, onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the user chooses the cancel option', async () => {
    const { onConfirm, onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('stays open and shows the error when the action fails', async () => {
    const { onClose } = setup(vi.fn().mockRejectedValue(new Error('boom')));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Yes, delete' })).toBeEnabled();
  });

  it('shows the server message for API errors', async () => {
    const { ApiError } = await import('@/common/api/http');
    setup(vi.fn().mockRejectedValue(new ApiError(409, 'Booking is already cancelled')));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Booking is already cancelled');
  });

  it('disables both buttons while the action is running (no double submit)', async () => {
    const { onConfirm } = setup(vi.fn().mockReturnValue(new Promise(() => undefined)));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /working/i })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeDisabled();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});