import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { dividendSchema } from '../utils/validation';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { year } = req.query;
    const where: any = { userId: req.userId };
    if (year) where.year = parseInt(year as string);

    const dividends = await prisma.dividend.findMany({
      where,
      include: { investment: { select: { ticker: true, name: true } } },
      orderBy: { paymentDate: 'desc' },
    });
    res.json(dividends);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = dividendSchema.parse(req.body);
    const dividend = await prisma.dividend.create({
      data: { ...data, userId: req.userId!, investmentId: data.investmentId ?? null },
    });
    res.status(201).json(dividend);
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
    const existing = await prisma.dividend.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Dividend not found' });
      return;
    }
    const data = dividendSchema.partial().parse(req.body);
    const dividend = await prisma.dividend.update({
      where: { id: req.params.id },
      data: { ...data, investmentId: data.investmentId === undefined ? undefined : data.investmentId ?? null },
    });
    res.json(dividend);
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
    const existing = await prisma.dividend.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Dividend not found' });
      return;
    }
    await prisma.dividend.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
