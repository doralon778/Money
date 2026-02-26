import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { transactionSchema } from '../utils/validation';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { accountId, category, type, from, to } = req.query;
    // Get user's account IDs for authorization
    const userAccounts = await prisma.bankAccount.findMany({
      where: { userId: req.userId },
      select: { id: true },
    });
    const accountIds = userAccounts.map((a) => a.id);

    const where: any = { bankAccountId: { in: accountIds } };
    if (accountId) where.bankAccountId = accountId as string;
    if (category) where.category = category;
    if (type) where.type = type;
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = new Date(from as string);
      if (to) where.date.lte = new Date(to as string);
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: { bankAccount: { select: { name: true, color: true } } },
      orderBy: { date: 'desc' },
    });
    res.json(transactions);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = transactionSchema.parse(req.body);
    // Verify the account belongs to the user
    const account = await prisma.bankAccount.findFirst({
      where: { id: data.bankAccountId, userId: req.userId },
    });
    if (!account) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }

    const transaction = await prisma.transaction.create({ data });

    // Update account balance
    const balanceChange = data.type === 'INCOME' ? data.amount : -data.amount;
    await prisma.bankAccount.update({
      where: { id: data.bankAccountId },
      data: { currentBalance: { increment: balanceChange } },
    });

    res.status(201).json(transaction);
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
    const existing = await prisma.transaction.findFirst({
      where: { id: req.params.id },
      include: { bankAccount: true },
    });
    if (!existing || existing.bankAccount.userId !== req.userId) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    const data = transactionSchema.partial().parse(req.body);
    const transaction = await prisma.transaction.update({
      where: { id: req.params.id },
      data,
    });
    res.json(transaction);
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
    const existing = await prisma.transaction.findFirst({
      where: { id: req.params.id },
      include: { bankAccount: true },
    });
    if (!existing || existing.bankAccount.userId !== req.userId) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    // Reverse balance change
    const balanceChange = existing.type === 'INCOME' ? -existing.amount : existing.amount;
    await prisma.bankAccount.update({
      where: { id: existing.bankAccountId },
      data: { currentBalance: { increment: balanceChange } },
    });

    await prisma.transaction.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
