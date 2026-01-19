# MTrac - Personal Finance & Splitwise Manager

A modern, full-stack financial tracking application built with Next.js, integrating seamlessly with Splitwise for expense management.

## Features

- 📊 **Transaction Management**: Track all your expenses in one place
- 💰 **Splitwise Integration**: Sync and manage Splitwise expenses
- 🏷️ **Entity Buckets**: Organize transactions by custom entities
- 📈 **Visual Analytics**: Interactive charts and spending insights
- 🔄 **Real-time Sync**: Automatic synchronization with Splitwise
- ✏️ **Smart Editing**: Edit transactions locally and sync back to Splitwise
- 📱 **Responsive Design**: Beautiful UI that works on all devices

## Tech Stack

- **Frontend**: Next.js 15, React, TypeScript, Framer Motion
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL with Prisma ORM
- **Styling**: Custom CSS with modern design patterns
- **Charts**: Recharts
- **API Integration**: Splitwise API v3.0

## Getting Started

### Prerequisites

- Node.js 18+ 
- PostgreSQL database
- Splitwise API Key

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables in `.env`:
   ```
   DATABASE_URL="postgresql://..."
   ```

4. Run database migrations:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

## Deployment

This app is optimized for deployment on Vercel with Vercel Postgres.

## License

MIT
