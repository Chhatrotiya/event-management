import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Modal } from '@/common/components/Modal';
import { Select } from '@/common/components/Select';

const OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'concert', label: 'Concert' },
  { value: 'sports', label: 'Sports' },
];

function Harness({ onValue = () => undefined }: { onValue?: (v: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <Select
      label="Category"
      value={value}
      options={OPTIONS}
      onChange={(v) => {
        setValue(v);
        onValue(v);
      }}
    />
  );
}

describe('Select', () => {
  it('shows the selected label and opens a listbox of options on click', async () => {
    render(<Harness />);
    const box = screen.getByRole('combobox', { name: 'Category' });
    expect(box).toHaveTextContent('All categories');
    expect(box).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(box);
    expect(box).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['All categories', 'Concert', 'Sports']);
  });

  it('chooses an option with the mouse and closes', async () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(screen.getByRole('option', { name: 'Sports' }));
    expect(onValue).toHaveBeenCalledWith('sports');
    expect(screen.getByRole('combobox')).toHaveTextContent('Sports');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('works from the keyboard: arrows move, Enter selects', async () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    screen.getByRole('combobox').focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onValue).toHaveBeenCalledWith('concert');
  });

  it('marks the current option as selected', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: 'All categories' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Concert' })).toHaveAttribute('aria-selected', 'false');
  });

  it('closes on Escape without closing the dialog around it', async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Filters" onClose={onClose}>
        <Harness />
      </Modal>,
    );
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when clicking elsewhere', async () => {
    render(
      <>
        <Harness />
        <button>elsewhere</button>
      </>,
    );
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(screen.getByRole('button', { name: 'elsewhere' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
