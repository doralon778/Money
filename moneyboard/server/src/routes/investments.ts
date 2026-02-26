import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { investmentSchema } from '../utils/validation';
import { getStockPrices } from '../services/stockPrices';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const investments = await prisma.investment.findMany({
      where: { userId: req.userId },
      orderBy: { ticker: 'asc' },
    });
    res.json(investments);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = investmentSchema.parse(req.body);
    const investment = await prisma.investment.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json(investment);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Validation error', details: err.errors });
      return;
    }
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.investment.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Investment not found' });
      return;
    }
    const data = investmentSchema.partial().parse(req.body);
    const investment = await prisma.investment.update({
      where: { id: req.params.id },
      data,
    });
    res.json(investment);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Validation error', details: err.errors });
      return;
    }
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.investment.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Investment not found' });
      return;
    }
    await prisma.investment.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/prices', async (req: AuthRequest, res: Response) => {
  try {
    const investments = await prisma.investment.findMany({
      where: { userId: req.userId, isActive: true },
    });
    const tickers = investments.map((i) => i.ticker);
    const prices = await getStockPrices(tickers);
    res.json(prices);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/snapshot', async (req: AuthRequest, res: Response) => {
  try {
    const investments = await prisma.investment.findMany({
      where: { userId: req.userId, isActive: true },
    });
    const tickers = investments.map((i) => i.ticker);
    const prices = await getStockPrices(tickers);

    // Get exchange rate for USD -> ILS
    const exchangeRate = await prisma.exchangeRate.findFirst({
      where: { fromCurrency: 'USD', toCurrency: 'ILS' },
    });
    const usdToIls = exchangeRate?.rate || 3.6;

    let totalValueILS = 0;
    for (const inv of investments) {
      const price = prices[inv.ticker];
      if (price) {
        const value = inv.quantity * price * 100; // in cents
        totalValueILS += inv.currency === 'USD' ? Math.round(value * usdToIls) : value;
      }
    }

    const snapshot = await prisma.investmentSnapshot.create({
      data: { userId: req.userId!, totalValue: totalValueILS },
    });
    res.status(201).json(snapshot);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
