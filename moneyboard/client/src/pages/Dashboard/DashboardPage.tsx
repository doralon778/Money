import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { useApi } from '../../hooks/useApi';
import { formatCurrency, getAmountColor } from '../../lib/formatCurrency';
import { OWNER_LABELS, OWNER_COLORS } from '../../lib/constants';
import type { DashboardSummary } from '../../types';
import { format } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Plus,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useNavigate } from 'react-router-dom';

export function DashboardPage() {
  const { data, loading } = useApi<DashboardSummary>('/dashboard/summary');
  const navigate = useNavigate();

  if (loading) {
    return (
      <PageContainer title="Dashboard">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2"><CardSkeleton /></div>
          <CardSkeleton />
        </div>
      </PageContainer>
    );
  }

  if (!data) return null;

  const cashFlowData = data.cashFlow.map((cf) => ({
    month: format(new Date(cf.month), 'MMM'),
    income: cf.income / 100,
    expenses: cf.expenses / 100,
  }));

  return (
    <PageContainer title="Dashboard" subtitle="Your financial overview">
      {/* Net Worth Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>Net Worth</CardTitle>
            <div className="p-2 rounded-lg bg-accent/10">
              <Wallet size={18} className="text-accent" />
            </div>
          </CardHeader>
          <p className="text-3xl font-bold">{formatCurrency(data.netWorth)}</p>
          <div className="flex gap-4 mt-3 text-xs text-muted">
            <span>Cash: {formatCurrency(data.totalCash)}</span>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Investments</CardTitle>
            <div className="p-2 rounded-lg bg-positive/10">
              <TrendingUp size={18} className="text-positive" />
            </div>
          </CardHeader>
          <p className="text-3xl font-bold">{formatCurrency(data.investmentsValue)}</p>
          <p className="text-xs text-muted mt-3">
            USD/ILS: {data.exchangeRate.toFixed(2)}
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Long-Term Savings</CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10">
              <PiggyBank size={18} className="text-purple-400" />
            </div>
          </CardHeader>
          <p className="text-3xl font-bold">{formatCurrency(data.totalSavings)}</p>
          <p className="text-xs text-muted mt-3">Gemel + Hishtalmut</p>
        </Card>
      </div>

      {/* Accounts Row */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-muted uppercase tracking-wide">Bank Accounts</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/accounts')}>
            View All
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.accounts.map((account) => (
            <Card
              key={account.id}
              onClick={() => navigate(`/accounts/${account.id}`)}
              className="relative overflow-hidden"
            >
              <div
                className="absolute top-0 left-0 w-1 h-full"
                style={{ backgroundColor: account.color }}
              />
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-sm">{account.name}</h3>
                <Badge className={OWNER_COLORS[account.owner]}>
                  {OWNER_LABELS[account.owner]}
                </Badge>
              </div>
              <p className="text-2xl font-bold">
                {formatCurrency(account.balance, account.currency)}
              </p>
            </Card>
          ))}
        </div>
      </div>

      {/* Charts + Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cash Flow Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Cash Flow</CardTitle>
          </CardHeader>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashFlowData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1E293B',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                  formatter={(value: number) => [formatCurrency(value * 100), '']}
                />
                <Bar dataKey="income" fill="#10B981" radius={[4, 4, 0, 0]} name="Income" />
                <Bar dataKey="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} name="Expenses" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Upcoming Payments */}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Payments</CardTitle>
            <Calendar size={18} className="text-muted" />
          </CardHeader>
          {data.upcoming.length === 0 ? (
            <p className="text-sm text-muted">No upcoming payments in the next 7 days</p>
          ) : (
            <div className="space-y-3">
              {data.upcoming.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{payment.name}</p>
                    <p className="text-xs text-muted">
                      Day {payment.dayOfMonth} &middot; {payment.account}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-negative">
                    -{formatCurrency(payment.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="mt-6 flex gap-3 flex-wrap">
        <Button variant="secondary" size="sm" onClick={() => navigate('/accounts')}>
          <Plus size={14} /> Add Transaction
        </Button>
        <Button variant="secondary" size="sm" onClick={() => navigate('/investments')}>
          <TrendingUp size={14} /> Investments
        </Button>
        <Button variant="secondary" size="sm" onClick={() => navigate('/savings')}>
          <PiggyBank size={14} /> Savings
        </Button>
      </div>
    </PageContainer>
  );
}
