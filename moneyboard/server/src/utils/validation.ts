import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const bankAccountSchema = z.object({
  name: z.string().min(1),
  owner: z.enum(['ME', 'PARTNER', 'JOINT']),
  currency: z.string().default('ILS'),
  currentBalance: z.number().int(),
  color: z.string().default('#06B6D4'),
  icon: z.string().default('bank'),
});

export const transactionSchema = z.object({
  bankAccountId: z.string().uuid(),
  amount: z.number().int(),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']),
  category: z.string(),
  description: z.string().default(''),
  date: z.string().transform((s) => new Date(s)),
  isRecurring: z.boolean().default(false),
  recurringRuleId: z.string().uuid().nullable().optional(),
});

export const recurringRuleSchema = z.object({
  bankAccountId: z.string().uuid(),
  name: z.string().min(1),
  amount: z.number().int(),
  type: z.enum(['INCOME', 'EXPENSE']),
  category: z.string(),
  frequency: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']),
  dayOfMonth: z.number().int().min(1).max(31).default(1),
  startDate: z.string().transform((s) => new Date(s)),
  endDate: z.string().transform((s) => new Date(s)).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const categorySchema = z.object({
  name: z.string().min(1),
  type: z.enum(['INCOME', 'EXPENSE']),
  icon: z.string().default('tag'),
  color: z.string().default('#94A3B8'),
});

export const investmentSchema = z.object({
  ticker: z.string().min(1),
  name: z.string().min(1),
  exchange: z.string().default('NASDAQ'),
  quantity: z.number().positive(),
  avgBuyPrice: z.number().int(),
  currency: z.string().default('USD'),
  purchaseDate: z.string().transform((s) => new Date(s)),
  notes: z.string().default(''),
});

export const longTermSavingSchema = z.object({
  type: z.enum(['GEMEL', 'HISHTALMUT']),
  providerName: z.string().min(1),
  accountNumber: z.string().optional(),
  currentValue: z.number().int().default(0),
  monthlyContribution: z.number().int().default(0),
  employerContribution: z.number().int().default(0),
  totalDeposited: z.number().int().default(0),
  startDate: z.string().transform((s) => new Date(s)),
  notes: z.string().default(''),
});

export const dividendSchema = z.object({
  investmentId: z.string().uuid().nullable().optional(),
  source: z.string().min(1),
  grossAmount: z.number().int(),
  taxAmount: z.number().int(),
  netAmount: z.number().int(),
  currency: z.string().default('USD'),
  paymentDate: z.string().transform((s) => new Date(s)),
  year: z.number().int(),
  notes: z.string().default(''),
});

export const bonusSchema = z.object({
  source: z.string().min(1),
  grossAmount: z.number().int(),
  taxAmount: z.number().int(),
  netAmount: z.number().int(),
  expectedDate: z.string().transform((s) => new Date(s)),
  actualDate: z.string().transform((s) => new Date(s)).nullable().optional(),
  year: z.number().int(),
  status: z.enum(['EXPECTED', 'RECEIVED']).default('EXPECTED'),
  notes: z.string().default(''),
});

export const exchangeRateSchema = z.object({
  fromCurrency: z.string().min(1),
  toCurrency: z.string().min(1),
  rate: z.number().positive(),
});
