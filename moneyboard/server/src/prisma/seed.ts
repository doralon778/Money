import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { subMonths, setDate } from 'date-fns';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clean existing data
  await prisma.savingsValueUpdate.deleteMany();
  await prisma.investmentSnapshot.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.recurringRule.deleteMany();
  await prisma.dividend.deleteMany();
  await prisma.annualBonus.deleteMany();
  await prisma.investment.deleteMany();
  await prisma.longTermSaving.deleteMany();
  await prisma.category.deleteMany();
  await prisma.bankAccount.deleteMany();
  await prisma.exchangeRate.deleteMany();
  await prisma.user.deleteMany();

  // Create user
  const hashedPassword = await bcrypt.hash('password123', 12);
  const user = await prisma.user.create({
    data: {
      email: 'dor@moneyboard.app',
      password: hashedPassword,
      name: 'Dor',
    },
  });
  console.log('Created user:', user.email);

  // Create categories
  const defaultCategories = [
    { name: 'Salary', type: 'INCOME' as const, icon: 'briefcase', color: '#10B981' },
    { name: 'Freelance', type: 'INCOME' as const, icon: 'code', color: '#06B6D4' },
    { name: 'Dividends', type: 'INCOME' as const, icon: 'trending-up', color: '#8B5CF6' },
    { name: 'Bonus', type: 'INCOME' as const, icon: 'gift', color: '#F59E0B' },
    { name: 'Rent', type: 'EXPENSE' as const, icon: 'home', color: '#EF4444' },
    { name: 'Groceries', type: 'EXPENSE' as const, icon: 'shopping-cart', color: '#F97316' },
    { name: 'Utilities', type: 'EXPENSE' as const, icon: 'zap', color: '#EAB308' },
    { name: 'Transportation', type: 'EXPENSE' as const, icon: 'car', color: '#64748B' },
    { name: 'Entertainment', type: 'EXPENSE' as const, icon: 'film', color: '#EC4899' },
    { name: 'Health', type: 'EXPENSE' as const, icon: 'heart', color: '#14B8A6' },
    { name: 'Insurance', type: 'EXPENSE' as const, icon: 'shield', color: '#6366F1' },
    { name: 'Subscriptions', type: 'EXPENSE' as const, icon: 'repeat', color: '#A855F7' },
    { name: 'Savings', type: 'EXPENSE' as const, icon: 'piggy-bank', color: '#22C55E' },
    { name: 'Other', type: 'EXPENSE' as const, icon: 'more-horizontal', color: '#94A3B8' },
  ];

  for (const cat of defaultCategories) {
    await prisma.category.create({ data: { ...cat, userId: user.id } });
  }
  console.log('Created categories');

  // Create bank accounts (amounts in agorot)
  const dorLeumi = await prisma.bankAccount.create({
    data: {
      userId: user.id,
      name: 'Dor - Leumi',
      owner: 'ME',
      currentBalance: 4520000, // ₪45,200
      color: '#06B6D4',
      icon: 'building',
    },
  });

  const noaDiscount = await prisma.bankAccount.create({
    data: {
      userId: user.id,
      name: 'Noa - Discount',
      owner: 'PARTNER',
      currentBalance: 2870000, // ₪28,700
      color: '#8B5CF6',
      icon: 'building',
    },
  });

  const jointHapoalim = await prisma.bankAccount.create({
    data: {
      userId: user.id,
      name: 'Joint - Hapoalim',
      owner: 'JOINT',
      currentBalance: 1250000, // ₪12,500
      color: '#F59E0B',
      icon: 'building',
    },
  });
  console.log('Created bank accounts');

  // Create recurring income rules
  const recurringData = [
    // Income
    { bankAccountId: jointHapoalim.id, name: 'Salary (Dor)', amount: 2500000, type: 'INCOME' as const, category: 'Salary', frequency: 'MONTHLY' as const, dayOfMonth: 1 },
    { bankAccountId: noaDiscount.id, name: 'Salary (Noa)', amount: 1800000, type: 'INCOME' as const, category: 'Salary', frequency: 'MONTHLY' as const, dayOfMonth: 1 },
    // Joint expenses
    { bankAccountId: jointHapoalim.id, name: 'Rent', amount: 650000, type: 'EXPENSE' as const, category: 'Rent', frequency: 'MONTHLY' as const, dayOfMonth: 1 },
    { bankAccountId: jointHapoalim.id, name: 'Arnona', amount: 45000, type: 'EXPENSE' as const, category: 'Utilities', frequency: 'MONTHLY' as const, dayOfMonth: 15 },
    { bankAccountId: jointHapoalim.id, name: 'Electricity (IEC)', amount: 38000, type: 'EXPENSE' as const, category: 'Utilities', frequency: 'MONTHLY' as const, dayOfMonth: 20 },
    { bankAccountId: jointHapoalim.id, name: 'Water (Mekorot)', amount: 12000, type: 'EXPENSE' as const, category: 'Utilities', frequency: 'MONTHLY' as const, dayOfMonth: 10 },
    { bankAccountId: jointHapoalim.id, name: 'Internet (Bezeq)', amount: 16000, type: 'EXPENSE' as const, category: 'Utilities', frequency: 'MONTHLY' as const, dayOfMonth: 5 },
    { bankAccountId: jointHapoalim.id, name: 'Gas (Pazgas)', amount: 8000, type: 'EXPENSE' as const, category: 'Utilities', frequency: 'MONTHLY' as const, dayOfMonth: 12 },
    { bankAccountId: jointHapoalim.id, name: 'Groceries', amount: 350000, type: 'EXPENSE' as const, category: 'Groceries', frequency: 'MONTHLY' as const, dayOfMonth: 1 },
    { bankAccountId: jointHapoalim.id, name: 'Health Insurance (Kupat Cholim)', amount: 20000, type: 'EXPENSE' as const, category: 'Health', frequency: 'MONTHLY' as const, dayOfMonth: 3 },
    // Dor's personal expenses
    { bankAccountId: dorLeumi.id, name: 'Phone (Partner)', amount: 8000, type: 'EXPENSE' as const, category: 'Subscriptions', frequency: 'MONTHLY' as const, dayOfMonth: 7 },
    { bankAccountId: dorLeumi.id, name: 'Gym', amount: 25000, type: 'EXPENSE' as const, category: 'Health', frequency: 'MONTHLY' as const, dayOfMonth: 1 },
    { bankAccountId: dorLeumi.id, name: 'Spotify', amount: 2700, type: 'EXPENSE' as const, category: 'Subscriptions', frequency: 'MONTHLY' as const, dayOfMonth: 15 },
    { bankAccountId: dorLeumi.id, name: 'Netflix', amount: 5500, type: 'EXPENSE' as const, category: 'Subscriptions', frequency: 'MONTHLY' as const, dayOfMonth: 20 },
  ];

  const createdRules = [];
  for (const rule of recurringData) {
    const created = await prisma.recurringRule.create({
      data: {
        ...rule,
        userId: user.id,
        startDate: new Date('2024-01-01'),
      },
    });
    createdRules.push(created);
  }
  console.log('Created recurring rules');

  // Generate transactions for last 6 months
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const monthDate = subMonths(now, i);
    for (const rule of createdRules) {
      const transactionDate = setDate(monthDate, Math.min(rule.dayOfMonth, 28));
      // Add some randomness to amounts (±10%)
      const variance = Math.round(rule.amount * (0.9 + Math.random() * 0.2));
      const amount = rule.category === 'Salary' || rule.category === 'Rent' ? rule.amount : variance;

      await prisma.transaction.create({
        data: {
          bankAccountId: rule.bankAccountId,
          amount,
          type: rule.type === 'INCOME' ? 'INCOME' : 'EXPENSE',
          category: rule.category,
          description: `${rule.name} (recurring)`,
          date: transactionDate,
          isRecurring: true,
          recurringRuleId: rule.id,
        },
      });
    }

    // Add some non-recurring transactions
    const extraTransactions = [
      { bankAccountId: jointHapoalim.id, amount: 15000 + Math.round(Math.random() * 10000), type: 'EXPENSE' as const, category: 'Entertainment', description: 'Restaurant dinner' },
      { bankAccountId: dorLeumi.id, amount: 8000 + Math.round(Math.random() * 5000), type: 'EXPENSE' as const, category: 'Transportation', description: 'Fuel' },
      { bankAccountId: jointHapoalim.id, amount: 20000 + Math.round(Math.random() * 15000), type: 'EXPENSE' as const, category: 'Entertainment', description: 'Weekend activity' },
      { bankAccountId: dorLeumi.id, amount: 5000 + Math.round(Math.random() * 10000), type: 'EXPENSE' as const, category: 'Other', description: 'Miscellaneous' },
    ];

    for (const tx of extraTransactions) {
      const day = 1 + Math.floor(Math.random() * 27);
      await prisma.transaction.create({
        data: {
          ...tx,
          date: setDate(monthDate, day),
        },
      });
    }
  }
  console.log('Generated transactions for 6 months');

  // Create investments (amounts in cents)
  const aaplInv = await prisma.investment.create({
    data: {
      userId: user.id,
      ticker: 'AAPL',
      name: 'Apple Inc.',
      exchange: 'NASDAQ',
      quantity: 15,
      avgBuyPrice: 14200, // $142.00
      currency: 'USD',
      purchaseDate: new Date('2023-06-15'),
    },
  });

  const msftInv = await prisma.investment.create({
    data: {
      userId: user.id,
      ticker: 'MSFT',
      name: 'Microsoft Corporation',
      exchange: 'NASDAQ',
      quantity: 10,
      avgBuyPrice: 31000, // $310.00
      currency: 'USD',
      purchaseDate: new Date('2023-03-10'),
    },
  });

  await prisma.investment.create({
    data: {
      userId: user.id,
      ticker: 'NVDA',
      name: 'NVIDIA Corporation',
      exchange: 'NASDAQ',
      quantity: 5,
      avgBuyPrice: 45000, // $450.00
      currency: 'USD',
      purchaseDate: new Date('2024-01-20'),
    },
  });

  await prisma.investment.create({
    data: {
      userId: user.id,
      ticker: 'VOO',
      name: 'Vanguard S&P 500 ETF',
      exchange: 'NASDAQ',
      quantity: 8,
      avgBuyPrice: 42000, // $420.00
      currency: 'USD',
      purchaseDate: new Date('2023-01-05'),
    },
  });

  const lumiInv = await prisma.investment.create({
    data: {
      userId: user.id,
      ticker: 'LUMI',
      name: 'Bank Leumi',
      exchange: 'TASE',
      quantity: 200,
      avgBuyPrice: 3200, // ₪32.00
      currency: 'ILS',
      purchaseDate: new Date('2023-09-01'),
    },
  });
  console.log('Created investments');

  // Create long-term savings (amounts in agorot)
  const hishtalmut = await prisma.longTermSaving.create({
    data: {
      userId: user.id,
      type: 'HISHTALMUT',
      providerName: 'Menora Mivtachim',
      currentValue: 18000000, // ₪180,000
      monthlyContribution: 250000, // ₪2,500
      employerContribution: 175000, // ₪1,750
      totalDeposited: 15300000, // ₪153,000
      startDate: new Date('2020-01-01'),
      notes: 'Keren Hishtalmut through AlfaCloud',
    },
  });

  const gemel = await prisma.longTermSaving.create({
    data: {
      userId: user.id,
      type: 'GEMEL',
      providerName: 'Harel',
      currentValue: 9500000, // ₪95,000
      monthlyContribution: 100000, // ₪1,000
      employerContribution: 0,
      totalDeposited: 8500000, // ₪85,000
      startDate: new Date('2021-06-01'),
      notes: 'Gemel savings fund',
    },
  });

  // Add value updates for charts
  for (let i = 11; i >= 0; i--) {
    const date = subMonths(now, i);
    await prisma.savingsValueUpdate.create({
      data: {
        savingId: hishtalmut.id,
        value: 18000000 - (i * 1200000) + Math.round(Math.random() * 200000),
        date,
      },
    });
    await prisma.savingsValueUpdate.create({
      data: {
        savingId: gemel.id,
        value: 9500000 - (i * 700000) + Math.round(Math.random() * 100000),
        date,
      },
    });
  }
  console.log('Created long-term savings');

  // Create dividends (amounts in cents/agorot)
  await prisma.dividend.create({
    data: {
      userId: user.id,
      investmentId: aaplInv.id,
      source: 'AAPL Dividend',
      grossAmount: 6700, // $67.00
      taxAmount: 1005, // $10.05 (15% US tax treaty)
      netAmount: 5695, // $56.95
      currency: 'USD',
      paymentDate: new Date('2025-08-15'),
      year: 2025,
      notes: 'Annual AAPL dividend',
    },
  });

  await prisma.dividend.create({
    data: {
      userId: user.id,
      investmentId: lumiInv.id,
      source: 'LUMI Dividend',
      grossAmount: 64000, // ₪640
      taxAmount: 16000, // ₪160 (25% Israeli tax)
      netAmount: 48000, // ₪480
      currency: 'ILS',
      paymentDate: new Date('2025-05-20'),
      year: 2025,
      notes: 'Annual Bank Leumi dividend',
    },
  });
  console.log('Created dividends');

  // Create annual bonuses (amounts in agorot)
  await prisma.annualBonus.create({
    data: {
      userId: user.id,
      source: 'AlfaCloud Annual Bonus',
      grossAmount: 3000000, // ₪30,000
      taxAmount: 1050000, // ₪10,500 (35% tax estimate)
      netAmount: 1950000, // ₪19,500
      expectedDate: new Date('2026-03-15'),
      year: 2025,
      status: 'EXPECTED',
      notes: '2025 performance bonus',
    },
  });
  console.log('Created bonuses');

  // Create exchange rate
  await prisma.exchangeRate.create({
    data: {
      fromCurrency: 'USD',
      toCurrency: 'ILS',
      rate: 3.6,
    },
  });
  console.log('Created exchange rate');

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
