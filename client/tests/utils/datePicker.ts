import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const LONG_MONTH = (m: number) => new Date(2000, m, 1).toLocaleString('en-IN', { month: 'long' });
const SHORT_MONTH = (m: number) => new Date(2000, m, 1).toLocaleString('en-IN', { month: 'short' });

/**
 * Drives the custom DatePicker the way a user does: open it, jump to the right year and month,
 * click the day and (for date-time pickers) set the time. `iso` is "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm".
 * Time assumes the picker's default of 6:00 PM when nothing was chosen yet.
 */
export async function pickDate(trigger: HTMLElement, iso: string) {
  const [date, time] = iso.split('T');
  const [year, month, day] = date.split('-').map(Number);
  await userEvent.click(trigger);
  const popover = within(await screen.findByRole('group', { name: /^choose/i }));

  const title = popover.getByRole('button', { name: /^[A-Za-z]+ \d{4}$/ });
  const shownYear = Number(title.textContent?.match(/\d{4}/)?.[0]);
  fireEvent.click(title);
  const yearSteps = year - shownYear;
  for (let i = 0; i < Math.abs(yearSteps); i++) {
    fireEvent.click(popover.getByRole('button', { name: yearSteps > 0 ? 'Next year' : 'Previous year' }));
  }
  fireEvent.click(popover.getByRole('button', { name: SHORT_MONTH(month - 1) }));
  fireEvent.click(popover.getByRole('button', { name: new RegExp(`, ${day} ${LONG_MONTH(month - 1)} ${year}$`) }));

  if (time) {
    const [hour, minute] = time.split(':').map(Number);
    const hour12 = hour % 12 || 12;
    for (let i = 0; i < (hour12 - 6 + 12) % 12; i++) fireEvent.click(popover.getByRole('button', { name: 'Increase hour' }));
    for (let i = 0; i < minute / 5; i++) fireEvent.click(popover.getByRole('button', { name: 'Increase minute' }));
    if (hour < 12) fireEvent.click(popover.getByRole('button', { name: 'Switch to AM' }));
    fireEvent.click(popover.getByRole('button', { name: 'Done' }));
  }
}
