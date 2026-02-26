import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { startOfMonth, endOfMonth, subMonths, addDays } from 'date-fns';
import { getStockPrices } from '../services/stockPrices';

const router = Router();
router.use(authenticate);

router.get('/summary', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;

    // Get all bank accounts
    const accounts = await prisma.bankAccount.findMany({
      where: { userId, isActive: true },
    });
    const totalCash = accounts.reduce((sum, a) => sum + a.currentBalance, 0);

    // Get investments value
    const investments = await prisma.investment.findMany({
      where: { userId, isActive: true },
    });
    const tickers = investments.map((i) => i.ticker);
    const prices = tickers.length > 0 ? await getStockPrices(tickers) : {};

    const exchangeRate = await prisma.exchangeRate.findFirst({
      where: { fromCurrency: 'USD', toCurrency: 'ILS' },
    });
    const usdToIls = exchangeRate?.rate || 3.6;

    let investmentsValueILS = 0;
    const investmentDetails = investments.map((inv) => {
      const currentPrice = prices[inv.ticker] || inv.avgBuyPrice / 100;
      const currentValueRaw = inv.quantity * currentPrice * 100; // cents
      const currentValueILS = inv.currency === 'USD' ? Math.round(currentValueRaw * usdToIls) : currentValueRaw;
      investmentsValueILS += currentValueILS;
      return {
        ...inv,
        currentPrice: Math.round(currentPrice * 100),
        currentValueILS,
      };
    });

    // Get long-term savings
    const savings = await prisma.longTermSaving.findMany({
      where: { userId },
    });
    const totalSavings = savings.reduce((sum, s) => sum + s.currentValue, 0);

    const netWorth = totalCash + investmentsValueILS + totalSavings;

    // Monthly cash flow (last 7 months)
    const now = new Date();
    const cashFlow = [];
    for (let i = 6; i >= 0; i--) {
      const monthDate = subMonths(now, i);
      const mStart = startOfMonth(monthDate);
      const mEnd = endOfMonth(monthDate);

      const userAccountIds = accounts.map((a) => a.id);

      const [incomeResult, expenseResult] = await Promise.all([
        prisma.transaction.aggregate({
          where: {
            bankAccountId: { in: userAccountIds },
            type: 'INCOME',
            date: { gte: mStart, lte: mEnd },
          },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: {
            bankAccountId: { in: userAccountIds },
            type: 'EXPENSE',
            date: { gte: mStart, lte: mEnd },
          },
          _sum: { amount: true },
        }),
      ]);

      cashFlow.push({
        month: mStart.toISOString(),
        income: incomeResult._sum.amount || 0,
        expenses: expenseResult._sum.amount || 0,
      });
    }

    // Upcoming payments (next 7 days)
    const upcomingRules = await prisma.recurringRule.findMany({
      where: { userId, isActive: true, type: 'EXPENSE' },
      include: { bankAccount: { select: { name: true } } },
    });

    const today = new Date();
    const next7Days = addDays(today, 7);
    const currentDay = today.getDate();
    const upcoming = upcomingRules
      .filter((rule) => {
        const ruleDay = rule.dayOfMonth;
        return ruleDay >= currentDay && ruleDay <= next7Days.getDate() + (next7Days.getMonth() > today.getMonth() ? 31 : 0);
      })
      .map((rule) => ({
        id: rule.id,
        name: rule.name,
        amount: rule.amount,
        dayOfMonth: rule.dayOfMonth,
        account: rule.bankAccount.name,
        category: rule.category,
      }));

    res.json({
      netWorth,
      totalCash,
      investmentsValue: investmentsValueILS,
      totalSavings,
      accounts: accounts.map((a) => ({
        id: a.id,
        name: a.name,
        owner: a.owner,
        balance: a.currentBalance,
        color: a.color,
        currency: a.currency,
      })),
      cashFlow,
      upcoming,
      exchangeRate: usdToIls,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/insights', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const accounts = await prisma.bankAccount.findMany({
      where: { userId },
      select: { id: true },
    });
    const accountIds = accounts.map((a) => a.id);

    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // Spending by category this month
    const expenses = await prisma.transaction.findMany({
      where: {
        bankAccountId: { in: accountIds },
        type: 'EXPENSE',
        date: { gte: monthStart, lte: monthEnd },
      },
    });

    const byCategory: Record<string, number> = {};
    for (const t of expenses) {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    }

    // 12-month income vs expenses
    const monthlyTrend = [];
    for (let i = 11; i >= 0; i--) {
      const monthDate = subMonths(now, i);
      const mStart = startOfMonth(monthDate);
      const mEnd = endOfMonth(monthDate);

      const [incomeResult, expenseResult] = await Promise.all([
        prisma.transaction.aggregate({
          where: {
            bankAccountId: { in: accountIds },
            type: 'INCOME',
            date: { gte: mStart, lte: mEnd },
          },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: {
            bankAccountId: { in: accountIds },
            type: 'EXPENSE',
            date: { gte: mStart, lte: mEnd },
          },
          _sum: { amount: true },
        }),
      ]);

      const income = incomeResult._sum.amount || 0;
      const exp = expenseResult._sum.amount || 0;
      monthlyTrend.push({
        month: mStart.toISOString(),
        income,
        expenses: exp,
        savings: income - exp,
        savingsRate: income > 0 ? Math.round(((income - exp) / income) * 100) : 0,
      });
    }

    // Recurring commitment ratio
    const recurringExpenses = await prisma.recurringRule.findMany({
      where: { userId, isActive: true, type: 'EXPENSE' },
    });
    const monthlyRecurring = recurringExpenses
      .filter((r) => r.frequency === 'MONTHLY')
      .reduce((sum, r) => sum + r.amount, 0);

    const recurringIncome = await prisma.recurringRule.findMany({
      where: { userId, isActive: true, type: 'INCOME' },
    });
    const monthlyIncome = recurringIncome
      .filter((r) => r.frequency === 'MONTHLY')
      .reduce((sum, r) => sum + r.amount, 0);

    const commitmentRatio = monthlyIncome > 0 ? Math.round((monthlyRecurring / monthlyIncome) * 100) : 0;

    res.json({
      spendingByCategory: byCategory,
      monthlyTrend,
      commitmentRatio,
      monthlyRecurringExpenses: monthlyRecurring,
      monthlyRecurringIncome: monthlyIncome,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
