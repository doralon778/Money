# MoneyBoard — Personal Financial Tracker

A full-stack personal finance tracking application built for Israeli users. Track bank accounts, recurring payments/income, investments (stocks, Gemel funds, Keren Hishtalmut), dividends, and annual bonuses — all in one unified dashboard.

## Tech Stack

- **Frontend:** React 18 + TypeScript, Vite, TailwindCSS, Recharts, React Router v6
- **Backend:** Node.js + Express + TypeScript, RESTful API
- **Database:** PostgreSQL with Prisma ORM
- **Auth:** JWT + bcrypt

## Quick Start

### Prerequisites

- Node.js 18+
- Docker (for PostgreSQL)

### 1. Start the Database

```bash
cd moneyboard
docker-compose up -d
```

### 2. Set Up the Server

```bash
cd server
cp ../.env.example .env   # or use the existing .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed        # Seed with demo data
npm run dev
```

### 3. Set Up the Client

```bash
cd client
npm install
npm run dev
```

### 4. Open the App

Visit [http://localhost:5173](http://localhost:5173)

**Demo credentials:**
- Email: `dor@moneyboard.app`
- Password: `password123`

## Features

- **Dashboard** — Net worth overview, bank accounts, monthly cash flow chart, upcoming payments
- **Bank Accounts** — Track multiple accounts (personal, partner, joint) with transaction history
- **Recurring Payments** — Manage recurring income and expenses, see committed cash flow
- **Investments** — Stock portfolio with live prices (via yahoo-finance2), P&L tracking
- **Long-Term Savings** — Gemel & Keren Hishtalmut tracking with vesting status
- **Dividends & Bonuses** — Track dividend payments and annual bonuses
- **Insights** — Spending breakdown, income vs expenses trends, savings rate, commitment ratio
- **Settings** — Category management, exchange rates, CSV export, dark/light theme

## API Endpoints

All endpoints prefixed with `/api/v1/`. See `server/src/routes/` for full details.

## Project Structure

```
moneyboard/
├── client/          # React frontend (Vite)
│   └── src/
│       ├── components/   # UI components
│       ├── pages/        # Page components
│       ├── context/      # Auth & Theme contexts
│       ├── hooks/        # Custom hooks
│       ├── lib/          # Utilities
│       └── types/        # TypeScript types
├── server/          # Express backend
│   └── src/
│       ├── routes/       # API routes
│       ├── middleware/    # Auth, error handling
│       ├── services/     # Stock prices, etc.
│       ├── prisma/       # Schema & seed
│       └── utils/        # Validation (Zod)
└── docker-compose.yml
```

## Notes

- All monetary values stored as integers (agorot/cents) to avoid floating point issues
- Stock prices cached for 15 minutes
- Default currency: ILS (₪), with USD support for stocks
- Dark mode is the default theme
