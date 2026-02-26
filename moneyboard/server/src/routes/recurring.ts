import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { recurringRuleSchema } from '../utils/validation';
import { addMonths, addQuarters, addYears, startOfMonth, endOfMonth, eachDayOfInterval, setDate, isWithinInterval } from 'date-fns';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const rules = await prisma.recurringRule.findMany({
      where: { userId: req.userId },
      include: { bankAccount: { select: { name: true, color: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json(rules);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = recurringRuleSchema.parse(req.body);
    const account = await prisma.bankAccount.findFirst({
      where: { id: data.bankAccountId, userId: req.userId },
    });
    if (!account) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    const rule = await prisma.recurringRule.create({
      data: { ...data, userId: req.userId!, endDate: data.endDate ?? null },
    });
    res.status(201).json(rule);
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
    const existing = await prisma.recurringRule.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    const data = recurringRuleSchema.partial().parse(req.body);
    const rule = await prisma.recurringRule.update({
      where: { id: req.params.id },
      data: { ...data, endDate: data.endDate === undefined ? undefined : data.endDate ?? null },
    });
    res.json(rule);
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
    const existing = await prisma.recurringRule.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    await prisma.recurringRule.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Generate transactions for a date range
router.post('/:id/generate', async (req: AuthRequest, res: Response) => {
  try {
    const rule = await prisma.recurringRule.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!rule) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }

    const { month, year } = req.body; // e.g., { month: 1, year: 2026 }
    const targetDate = new Date(year, month - 1, 1);
    const monthStart = startOfMonth(targetDate);
    const monthEnd = endOfMonth(targetDate);

    // Check if a transaction already exists for this rule in this period
    const existing = await prisma.transaction.findFirst({
      where: {
        recurringRuleId: rule.id,
        date: { gte: monthStart, lte: monthEnd },
      },
    });

    if (existing) {
      res.status(400).json({ error: 'Transaction already generated for this period' });
      return;
    }

    // Determine if this rule should fire in this month
    let shouldGenerate = false;
    if (rule.frequency === 'MONTHLY') {
      shouldGenerate = true;
    } else if (rule.frequency === 'QUARTERLY') {
      const monthsSinceStart = (targetDate.getFullYear() - rule.startDate.getFullYear()) * 12 + (targetDate.getMonth() - rule.startDate.getMonth());
      shouldGenerate = monthsSinceStart % 3 === 0;
    } else if (rule.frequency === 'YEARLY') {
      shouldGenerate = targetDate.getMonth() === rule.startDate.getMonth();
    }

    if (!shouldGenerate) {
      res.status(400).json({ error: 'Rule does not apply to this period' });
      return;
    }

    const transactionDate = setDate(targetDate, Math.min(rule.dayOfMonth, 28));

    const transaction = await prisma.transaction.create({
      data: {
        bankAccountId: rule.bankAccountId,
        amount: rule.amount,
        type: rule.type === 'INCOME' ? 'INCOME' : 'EXPENSE',
        category: rule.category,
        description: `${rule.name} (recurring)`,
        date: transactionDate,
        isRecurring: true,
        recurringRuleId: rule.id,
      },
    });

    // Update account balance
    const balanceChange = rule.type === 'INCOME' ? rule.amount : -rule.amount;
    await prisma.bankAccount.update({
      where: { id: rule.bankAccountId },
      data: { currentBalance: { increment: balanceChange } },
    });

    res.status(201).json(transaction);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
