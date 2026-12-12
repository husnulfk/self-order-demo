# Kopi Teduh — Cafe Self-Order Demo

Frontend-only demo of a table-based QR self-ordering app and staff dashboard for a coffee shop. All menu items, orders, tables, and daily reports are stored in `localStorage`, so it runs without a backend server.

## Features

**Customer flow**
- Table selection (`Meja 01`–`Meja 06`) and camera QR scanner
- Searchable menu with sticky category tabs, variants (Hot/Iced, Regular/Large), add-ons, and item notes
- Cart drawer with quantity controls and order summary
- Simulated QRIS payment screen with 1-click payment confirmation
- Live order status tracking (`pending_payment` → `paid` → `preparing` → `ready` → `completed`)

**Staff dashboard (`/admin`)**
- Order board for managing incoming orders and printing/previewing receipts
- Sales history with search, status filter, and pagination
- Daily sales recap (revenue, order counts, category/item/hourly/table breakdown)
- Menu, category, table QR, and staff account management
- One-click data reset to restore default seed data

## Demo Accounts

Login at `/admin/login` using the quick-role buttons or any password with these usernames:

| Username | Role | Access |
| --- | --- | --- |
| `owner` | Owner | Full access (orders, history, recap, menu, tables, accounts) |
| `kasir` | Cashier | Order board, sales history, daily recap |
| `dapur` | Kitchen | Order board only |

## Stack

- React 19, TypeScript, Vite
- Tailwind CSS v4
- TanStack Query v5, React Router v7
- `qrcode.react` (QRIS & table QR generation), `jsqr` (camera QR scanner)

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Structure

```text
public/
  menu/           # Cafe menu product images
src/
  components/     # Shared UI (menu cards, modals, cart, admin layout)
  lib/            # localStorage mock DB (demoStore.ts), API adapter, cart & auth context
  pages/
    customer/     # Home, Menu, Payment, Order Status
    admin/        # Login, Order Board, History, Daily Recap, Menu, Tables, Users
```
