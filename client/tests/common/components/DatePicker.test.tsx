import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { DatePicker } from '@/common/components/DatePicker';
import { Modal } from '@/common/components/Modal';
import { pickDate } from '../../utils/datePicker';

function Harness({ initial = '', withTime = false, onValue = () => undefined }: { initial?: string; withTime?: boolean; onValue?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <DatePicker
      label="Start"
      withTime={withTime}
      value={value}
      onChange={(v) => {
        setValue(v);
        onValue(v);
      }}
    />
  );
}
const trigger = () => screen.getByRole('button', { name: /^start/i });

describe('DatePicker', () => {
  it('stays inside the screen: the popover is height-limited and scrolls, and is compact', async () => {
    render(<Harness withTime initial="2029-11-20T18:00" />);
    await userEvent.click(trigger());
    const popover = screen.getByRole('group', { name: /choose start/i });
    expect(popover.style.maxHeight).toMatch(/^\d+px$/);
    expect(popover).toHaveClass('overflow-y-auto');
    // the height limit is generous enough that the full calendar + time row fits without a scrollbar
    expect(parseInt(popover.style.maxHeight, 10)).toBeGreaterThanOrEqual(460);
    expect(popover).toHaveClass('w-64');
    // calendar days are small tap targets, not the old 36px circles
    expect(screen.getByRole('button', { name: /, 14 November/ })).toHaveClass('h-8');
  });

  it('shows a placeholder, then the chosen date in a friendly format', async () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    expect(trigger()).toHaveTextContent('Select date');

    await pickDate(trigger(), '2031-02-14');
    expect(onValue).toHaveBeenLastCalledWith('2031-02-14');
    expect(trigger()).toHaveTextContent('14 Feb 2031');
    expect(screen.queryByRole('group', { name: /choose/i })).not.toBeInTheDocument();
  });

  it('opens on the month of the current value and marks the chosen day', async () => {
    render(<Harness initial="2029-11-20" />);
    await userEvent.click(trigger());
    expect(screen.getByRole('button', { name: 'November 2029' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /, 20 November 2029$/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /, 21 November 2029$/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('moves between months with the arrows', async () => {
    render(<Harness initial="2029-01-31" />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('button', { name: 'February 2029' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('button', { name: 'December 2028' })).toBeInTheDocument();
  });

  it('picks a date and a time and emits a date-time value', async () => {
    const onValue = vi.fn();
    render(<Harness withTime onValue={onValue} />);
    await pickDate(trigger(), '2031-02-14T09:30');
    expect(onValue).toHaveBeenLastCalledWith('2031-02-14T09:30');
    expect(trigger()).toHaveTextContent(/14 Feb 2031, 9:30\s?am/i);
  });

  it('keeps the time when another day is chosen', async () => {
    const onValue = vi.fn();
    render(<Harness initial="2031-02-14T21:15" withTime onValue={onValue} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: /, 20 February 2031$/ }));
    expect(onValue).toHaveBeenLastCalledWith('2031-02-20T21:15');
  });

  it('is usable from the keyboard', async () => {
    const onValue = vi.fn();
    render(<Harness initial="2031-02-14" onValue={onValue} />);
    trigger().focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: /, 14 February 2031$/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{Enter}');
    expect(onValue).toHaveBeenLastCalledWith('2031-02-22');
    expect(trigger()).toHaveFocus();
  });

  it('clears the value', async () => {
    const onValue = vi.fn();
    render(<Harness initial="2031-02-14" onValue={onValue} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onValue).toHaveBeenLastCalledWith('');
    expect(trigger()).toHaveTextContent('Select date');
  });

  it('selects today from the footer shortcut', async () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    expect(onValue).toHaveBeenLastCalledWith(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  });

  it('shows a validation message', () => {
    render(<DatePicker label="Start" value="" onChange={() => undefined} error="Date is required" />);
    expect(trigger()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Date is required')).toBeInTheDocument();
  });

  it('closes on Escape without closing a dialog around it', async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Event" onClose={onClose}>
        <Harness />
      </Modal>,
    );
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: /choose/i })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
