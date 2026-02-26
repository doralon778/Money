export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export type AccountOwner = 'ME' | 'PARTNER' | 'JOINT';
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';
export type CategoryType = 'INCOME' | 'EXPENSE';
export type Frequency = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
export type SavingsType = 'GEMEL' | 'HISHTALMUT';
export type BonusStatus = 'EXPECTED' | 'RECEIVED';

export interface BankAccount {
  id: string;
  userId: string;
  name: string;
  owner: AccountOwner;
  currency: string;
  currentBalance: number; // in agorot/cents
  color: string;
  icon: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  bankAccountId: string;
  amount: number;
  type: TransactionType;
  category: string;
  description: string;
  date: string;
  isRecurring: boolean;
  recurringRuleId: string | null;
  createdAt: string;
  bankAccount?: { name: string; color: string };
}

export interface RecurringRule {
  id: string;
  userId: string;
  bankAccountId: string;
  name: string;
  amount: number;
  type: TransactionType;
  category: string;
  frequency: Frequency;
  dayOfMonth: number;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  createdAt: string;
  bankAccount?: { name: string; color: string };
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
}

export interface Investment {
  id: string;
  userId: string;
  ticker: string;
  name: string;
  exchange: string;
  quantity: number;
  avgBuyPrice: number;
  currency: string;
  purchaseDate: string;
  notes: string;
  isActive: boolean;
}

export interface LongTermSaving {
  id: string;
  userId: string;
  type: SavingsType;
  providerName: string;
  accountNumber: string | null;
  currentValue: number;
  lastUpdatedValue: string;
  monthlyContribution: number;
  employerContribution: number;
  totalDeposited: number;
  startDate: string;
  notes: string;
  valueUpdates?: SavingsValueUpdate[];
}

export interface SavingsValueUpdate {
  id: string;
  savingId: string;
  value: number;
  date: string;
}

export interface Dividend {
  id: string;
  userId: string;
  investmentId: string | null;
  source: string;
  grossAmount: number;
  taxAmount: number;
  netAmount: number;
  currency: string;
  paymentDate: string;
  year: number;
  notes: string;
  investment?: { ticker: string; name: string };
}

export interface AnnualBonus {
  id: string;
  userId: string;
  source: string;
  grossAmount: number;
  taxAmount: number;
  netAmount: number;
  expectedDate: string;
  actualDate: string | null;
  year: number;
  status: BonusStatus;
  notes: string;
}

export interface ExchangeRate {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: number;
  updatedAt: string;
}

export interface DashboardSummary {
  netWorth: number;
  totalCash: number;
  investmentsValue: number;
  totalSavings: number;
  accounts: {
    id: string;
    name: string;
    owner: AccountOwner;
    balance: number;
    color: string;
    currency: string;
  }[];
  cashFlow: {
    month: string;
    income: number;
    expenses: number;
  }[];
  upcoming: {
    id: string;
    name: string;
    amount: number;
    dayOfMonth: number;
    account: string;
    category: string;
  }[];
  exchangeRate: number;
}

export interface InsightsData {
  spendingByCategory: Record<string, number>;
  monthlyTrend: {
    month: string;
    income: number;
    expenses: number;
    savings: number;
    savingsRate: number;
  }[];
  commitmentRatio: number;
  monthlyRecurringExpenses: number;
  monthlyRecurringIncome: number;
}
