import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import accountRoutes from './routes/accounts';
import transactionRoutes from './routes/transactions';
import recurringRoutes from './routes/recurring';
import categoryRoutes from './routes/categories';
import investmentRoutes from './routes/investments';
import savingsRoutes from './routes/savings';
import dividendRoutes from './routes/dividends';
import bonusRoutes from './routes/bonuses';
import dashboardRoutes from './routes/dashboard';
import settingsRoutes from './routes/settings';

dotenv.config();

export const prisma = new PrismaClient();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/accounts', accountRoutes);
app.use('/api/v1/transactions', transactionRoutes);
app.use('/api/v1/recurring', recurringRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/investments', investmentRoutes);
app.use('/api/v1/savings', savingsRoutes);
app.use('/api/v1/dividends', dividendRoutes);
app.use('/api/v1/bonuses', bonusRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/settings', settingsRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`MoneyBoard server running on port ${PORT}`);
});

export default app;
