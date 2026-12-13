# Docs

| File | What it is |
|------|------------|
| [api.md](api.md) | REST API reference: auth cookies and CSRF, events, bookings (including the admin event bookings list), error rules |
| [deployment.md](deployment.md) | Deploying the backend and frontend to Vercel: files, environment variables, steps and troubleshooting |
| [test-report.md](test-report.md) | Test counts per file, coverage, how the tests were written (TDD) and how to reproduce them |
| [screenshots/](screenshots) | Screenshots of the redesigned UI used in the main [README](../README.md) |

## Screenshots

| File | Screen |
|------|--------|
| `01-login.png`, `02-register.png` | Sign in and create an account |
| `03-events-dashboard.png` | Upcoming events: seats left, low-seat highlight, sold out |
| `04a-filters-panel.png`, `04-search-filter.png` | Filters side panel and the filtered result |
| `05-book-dialog.png`, `15-ticket-limit.png` | Booking dialog and the ticket count stopping at the seats left |
| `06-my-bookings.png`, `07-cancel-confirmation.png` | My Bookings and the cancel confirmation |
| `08-admin-events.png`, `12-admin-row-menu.png` | Manage events (admin) and the three-dot actions menu |
| `13-admin-event-details.png` | Event details (admin): sales summary and bookings with users |
| `09-admin-event-form.png`, `14-date-picker.png` | Add event form and the compact date and time picker |
| `10-mobile-events.png`, `11-mobile-menu.png` | Mobile layout and slide-in menu |

They were captured from the running app (desktop 1440x900, mobile 390x844 at 2x) against a throwaway demo
database, never the development one. The demo data is not committed: it was a handful of events across all
categories (one sold out, one almost sold out, one already started), a regular user with confirmed, cancelled
and started bookings, an admin, and a few more attendees for the event details page.

## Where things are explained

- Setup, admin account, commands and troubleshooting: main [README](../README.md)
- Design decisions (refresh-token rotation, cookies and CSRF, atomic seat reservation): "Design decisions worth knowing" in the main README
- Business rules and how each is enforced: "Business rules and how they are enforced" in the main README
- Chat history with the AI tool: [`../prompts/`](../prompts), unmodified
