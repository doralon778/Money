import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { useApi } from '../../hooks/useApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { CHART_COLORS } from '../../lib/constants';
import type { InsightsData } from '../../types';
import { format } from 'date-fns';
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { BarChart3, TrendingUp, PieChartIcon, Target } from 'lucide-react';

export function InsightsPage() {
  const { data, loading } = useApi<InsightsData>('/dashboard/insights');

  if (loading) {
    return (
      <PageContainer title="Insights">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => <CardSkeleton key={i} />)}
        </div>
      </PageContainer>
    );
  }

  if (!data) return null;

  // Spending by category
  const categoryData = Object.entries(data.spendingByCategory)
    .map(([name, amount], i) => ({
      name,
      value: amount / 100,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }))
    .sort((a, b) => b.value - a.value);

  // Monthly trend
  const trendData = data.monthlyTrend.map((m) => ({
    month: format(new Date(m.month), 'MMM'),
    income: m.income / 100,
    expenses: m.expenses / 100,
    savings: m.savings / 100,
  }));

  // Savings rate trend
  const savingsRateData = data.monthlyTrend.map((m) => ({
    month: format(new Date(m.month), 'MMM'),
    rate: m.savingsRate,
  }));

  return (
    <PageContainer title="Insights" subtitle="Understanding your financial patterns">
      {/* Top metric cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <div className="flex items-center gap-2 mb-2">
            <Target size={16} className="text-accent" />
            <CardTitle>Commitment Ratio</CardTitle>
          </div>
          <p className="text-3xl font-bold">{data.commitmentRatio}%</p>
          <p className="text-xs text-muted mt-1">
            {data.commitmentRatio}% of income is committed to recurring expenses
          </p>
        </Card>
        <Card>
          <CardTitle>Monthly Recurring Income</CardTitle>
          <p className="text-2xl font-bold text-positive mt-2">{formatCurrency(data.monthlyRecurringIncome)}</p>
        </Card>
        <Card>
          <CardTitle>Monthly Recurring Expenses</CardTitle>
          <p className="text-2xl font-bold text-negative mt-2">{formatCurrency(data.monthlyRecurringExpenses)}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by Category */}
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <PieChartIcon size={16} /> Monthly Spending Breakdown
              </span>
            </CardTitle>
          </CardHeader>
          {categoryData.length === 0 ? (
            <p className="text-sm text-muted text-center py-8">No expenses this month</p>
          ) : (
            <div className="flex items-center gap-4">
              <div className="w-40 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={35}
                      outerRadius={65}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {categoryData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', color: '#fff' }}
                      formatter={(value: number) => [`₪${value.toLocaleString()}`, '']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5">
                {categoryData.slice(0, 6).map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span className="text-muted">{cat.name}</span>
                    </div>
                    <span className="font-medium">₪{cat.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Income vs Expenses Trend */}
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <BarChart3 size={16} /> Income vs Expenses
              </span>
            </CardTitle>
          </CardHeader>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', color: '#fff' }}
                  formatter={(value: number) => [`₪${value.toLocaleString()}`, '']}
                />
                <Legend />
                <Bar dataKey="income" fill="#10B981" radius={[4, 4, 0, 0]} name="Income" />
                <Bar dataKey="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} name="Expenses" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Savings Rate Trend */}
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <TrendingUp size={16} /> Savings Rate
              </span>
            </CardTitle>
          </CardHeader>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={savingsRateData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', color: '#fff' }}
                  formatter={(value: number) => [`${value}%`, 'Savings Rate']}
                />
                <Line type="monotone" dataKey="rate" stroke="#06B6D4" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Net Savings per Month */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Net Savings</CardTitle>
          </CardHeader>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', color: '#fff' }}
                  formatter={(value: number) => [`₪${value.toLocaleString()}`, '']}
                />
                <Bar
                  dataKey="savings"
                  name="Net Savings"
                  radius={[4, 4, 0, 0]}
                >
                  {trendData.map((entry, i) => (
                    <Cell key={i} fill={entry.savings >= 0 ? '#10B981' : '#EF4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
