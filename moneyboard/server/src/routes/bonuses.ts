import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { bonusSchema } from '../utils/validation';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { year } = req.query;
    const where: any = { userId: req.userId };
    if (year) where.year = parseInt(year as string);

    const bonuses = await prisma.annualBonus.findMany({
      where,
      orderBy: { year: 'desc' },
    });
    res.json(bonuses);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = bonusSchema.parse(req.body);
    const bonus = await prisma.annualBonus.create({
      data: { ...data, userId: req.userId!, actualDate: data.actualDate ?? null },
    });
    res.status(201).json(bonus);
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
    const existing = await prisma.annualBonus.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Bonus not found' });
      return;
    }
    const data = bonusSchema.partial().parse(req.body);
    const bonus = await prisma.annualBonus.update({
      where: { id: req.params.id },
      data: { ...data, actualDate: data.actualDate === undefined ? undefined : data.actualDate ?? null },
    });
    res.json(bonus);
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
    const existing = await prisma.annualBonus.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Bonus not found' });
      return;
    }
    await prisma.annualBonus.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
