import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { exchangeRateSchema } from '../utils/validation';
import { format } from 'date-fns';

const router = Router();
router.use(authenticate);

router.get('/exchange-rates', async (_req: AuthRequest, res: Response) => {
  try {
    const rates = await prisma.exchangeRate.findMany();
    res.json(rates);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/exchange-rates', async (_req: AuthRequest, res: Response) => {
  try {
    const data = exchangeRateSchema.parse(_req.body);
    const rate = await prisma.exchangeRate.upsert({
      where: {
        fromCurrency_toCurrency: {
          fromCurrency: data.fromCurrency,
          toCurrency: data.toCurrency,
        },
      },
      create: data,
      update: { rate: data.rate },
    });
    res.json(rate);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Validation error', details: err.errors });
      return;
    }
    res.status(500).json({ error: err.message });
  }
});

router.get('/export', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;

    // Get all user accounts
    const accounts = await prisma.bankAccount.findMany({
      where: { userId },
    });
    const accountIds = accounts.map((a) => a.id);

    // Get all transactions
    const transactions = await prisma.transaction.findMany({
      where: { bankAccountId: { in: accountIds } },
      include: { bankAccount: { select: { name: true } } },
      orderBy: { date: 'desc' },
    });

    // Build CSV
    const headers = ['Date', 'Account', 'Type', 'Category', 'Description', 'Amount'];
    const rows = transactions.map((t) => [
      format(t.date, 'yyyy-MM-dd'),
      t.bankAccount.name,
      t.type,
      t.category,
      `"${t.description.replace(/"/g, '""')}"`,
      (t.amount / 100).toFixed(2),
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=moneyboard-export-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    res.send(csv);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
