import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { longTermSavingSchema } from '../utils/validation';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const savings = await prisma.longTermSaving.findMany({
      where: { userId: req.userId },
      include: { valueUpdates: { orderBy: { date: 'desc' }, take: 12 } },
      orderBy: { type: 'asc' },
    });
    res.json(savings);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = longTermSavingSchema.parse(req.body);
    const saving = await prisma.longTermSaving.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json(saving);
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
    const existing = await prisma.longTermSaving.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Saving not found' });
      return;
    }
    const data = longTermSavingSchema.partial().parse(req.body);
    const saving = await prisma.longTermSaving.update({
      where: { id: req.params.id },
      data,
    });
    res.json(saving);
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
    const existing = await prisma.longTermSaving.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Saving not found' });
      return;
    }
    await prisma.longTermSaving.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/update-value', async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.longTermSaving.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Saving not found' });
      return;
    }

    const { value } = req.body;
    if (typeof value !== 'number') {
      res.status(400).json({ error: 'Value must be a number' });
      return;
    }

    const [update] = await Promise.all([
      prisma.savingsValueUpdate.create({
        data: { savingId: req.params.id, value },
      }),
      prisma.longTermSaving.update({
        where: { id: req.params.id },
        data: { currentValue: value, lastUpdatedValue: new Date() },
      }),
    ]);

    res.status(201).json(update);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
