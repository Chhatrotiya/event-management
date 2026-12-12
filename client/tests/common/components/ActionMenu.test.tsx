import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ActionMenu } from '@/common/components/ActionMenu';

const onEdit = vi.fn();
const onDelete = vi.fn();

const renderMenu = () =>
  render(
    <MemoryRouter>
      <ActionMenu
        label="Actions for Rock Night"
        items={[
          { label: 'View details', icon: 'eye', to: '/admin/events/e1' },
          { label: 'Edit', icon: 'edit', onSelect: onEdit },
          { label: 'Delete', icon: 'trash', onSelect: onDelete, danger: true },
        ]}
      />
    </MemoryRouter>,
  );
const trigger = () => screen.getByRole('button', { name: 'Actions for Rock Night' });

beforeEach(() => vi.resetAllMocks());

describe('ActionMenu', () => {
  it('is closed until the three-dot button is pressed', async () => {
    renderMenu();
    expect(trigger()).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await userEvent.click(trigger());
    expect(screen.getByRole('menu', { name: 'Actions for Rock Night' })).toBeInTheDocument();
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['View details', 'Edit', 'Delete']);
  });

  it('runs the chosen action and closes', async () => {
    renderMenu();
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders link items as links', async () => {
    renderMenu();
    await userEvent.click(trigger());
    expect(screen.getByRole('menuitem', { name: 'View details' })).toHaveAttribute('href', '/admin/events/e1');
  });

  it('closes on Escape and returns focus to the button', async () => {
    renderMenu();
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it('closes when clicking outside', async () => {
    renderMenu();
    await userEvent.click(trigger());
    await userEvent.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('toggles closed when the button is pressed again', async () => {
    renderMenu();
    await userEvent.click(trigger());
    await userEvent.click(trigger());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('is fully keyboard operable: arrows move, Enter chooses, Home/End jump', async () => {
    renderMenu();
    trigger().focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('menuitem', { name: 'View details' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'View details' })).toHaveFocus(); // wraps
    await userEvent.keyboard('{ArrowUp}{Enter}');
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(trigger()).toHaveFocus();
  });
});
