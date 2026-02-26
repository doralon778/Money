import { useState } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { CardSkeleton, TableSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useApi } from '../../hooks/useApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { FREQUENCY_LABELS } from '../../lib/constants';
import type { RecurringRule, BankAccount } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { Plus, Repeat, ArrowUpRight, ArrowDownRight, Pause, Play } from 'lucide-react';

export function RecurringPage() {
  const { data: rules, loading, refetch } = useApi<RecurringRule[]>('/recurring');
  const { data: accounts } = useApi<BankAccount[]>('/accounts');
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    bankAccountId: '',
    name: '',
    amount: '',
    type: 'EXPENSE',
    category: '',
    frequency: 'MONTHLY',
    dayOfMonth: '1',
    startDate: new Date().toISOString().split('T')[0],
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/recurring', {
        ...form,
        amount: Math.round(parseFloat(form.amount) * 100),
        dayOfMonth: parseInt(form.dayOfMonth),
      });
      toast.success('Recurring rule created');
      setShowModal(false);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create rule');
    }
  };

  const toggleActive = async (rule: RecurringRule) => {
    try {
      await api.put(`/recurring/${rule.id}`, { isActive: !rule.isActive });
      toast.success(rule.isActive ? 'Rule paused' : 'Rule activated');
      refetch();
    } catch (err: any) {
      toast.error('Failed to update rule');
    }
  };

  const incomeRules = rules?.filter((r) => r.type === 'INCOME') || [];
  const expenseRules = rules?.filter((r) => r.type === 'EXPENSE') || [];

  const monthlyIncome = incomeRules
    .filter((r) => r.isActive && r.frequency === 'MONTHLY')
    .reduce((sum, r) => sum + r.amount, 0);
  const monthlyExpenses = expenseRules
    .filter((r) => r.isActive && r.frequency === 'MONTHLY')
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <PageContainer
      title="Recurring Payments & Income"
      subtitle="Manage your recurring financial commitments"
      action={
        <Button onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Rule
        </Button>
      }
    >
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardTitle>Monthly Income</CardTitle>
          <p className="text-2xl font-bold text-positive mt-2">{formatCurrency(monthlyIncome)}</p>
        </Card>
        <Card>
          <CardTitle>Monthly Expenses</CardTitle>
          <p className="text-2xl font-bold text-negative mt-2">{formatCurrency(monthlyExpenses)}</p>
        </Card>
        <Card>
          <CardTitle>Committed Cash Flow</CardTitle>
          <p className={`text-2xl font-bold mt-2 ${monthlyIncome - monthlyExpenses >= 0 ? 'text-positive' : 'text-negative'}`}>
            {formatCurrency(monthlyIncome - monthlyExpenses)}
          </p>
        </Card>
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : !rules || rules.length === 0 ? (
        <EmptyState
          icon={<Repeat size={48} />}
          title="No recurring rules"
          description="Set up your recurring income and expenses to track your committed cash flow."
          action={<Button onClick={() => setShowModal(true)}><Plus size={14} /> Add Rule</Button>}
        />
      ) : (
        <div className="space-y-6">
          {/* Income Section */}
          {incomeRules.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <span className="flex items-center gap-2">
                    <ArrowUpRight size={16} className="text-positive" /> Recurring Income
                  </span>
                </CardTitle>
              </CardHeader>
              <div className="divide-y divide-navy-700/50">
                {incomeRules.map((rule) => (
                  <RuleRow key={rule.id} rule={rule} onToggle={toggleActive} />
                ))}
              </div>
            </Card>
          )}

          {/* Expenses Section */}
          {expenseRules.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <span className="flex items-center gap-2">
                    <ArrowDownRight size={16} className="text-negative" /> Recurring Expenses
                  </span>
                </CardTitle>
              </CardHeader>
              <div className="divide-y divide-navy-700/50">
                {expenseRules.map((rule) => (
                  <RuleRow key={rule.id} rule={rule} onToggle={toggleActive} />
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Recurring Rule">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Rent, Salary"
            required
          />
          <Select
            label="Account"
            value={form.bankAccountId}
            onChange={(e) => setForm({ ...form, bankAccountId: e.target.value })}
            options={[
              { value: '', label: 'Select account' },
              ...(accounts || []).map((a) => ({ value: a.id, label: a.name })),
            ]}
          />
          <Select
            label="Type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            options={[
              { value: 'EXPENSE', label: 'Expense' },
              { value: 'INCOME', label: 'Income' },
            ]}
          />
          <Input
            label="Amount"
            type="number"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0.00"
            required
          />
          <Input
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            placeholder="e.g., Utilities"
            required
          />
          <Select
            label="Frequency"
            value={form.frequency}
            onChange={(e) => setForm({ ...form, frequency: e.target.value })}
            options={[
              { value: 'MONTHLY', label: 'Monthly' },
              { value: 'QUARTERLY', label: 'Quarterly' },
              { value: 'YEARLY', label: 'Yearly' },
            ]}
          />
          <Input
            label="Day of Month"
            type="number"
            min="1"
            max="31"
            value={form.dayOfMonth}
            onChange={(e) => setForm({ ...form, dayOfMonth: e.target.value })}
            required
          />
          <Input
            label="Start Date"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            required
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Create Rule</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}

function RuleRow({ rule, onToggle }: { rule: RecurringRule; onToggle: (r: RecurringRule) => void }) {
  return (
    <div className={`flex items-center justify-between py-3 px-1 ${!rule.isActive ? 'opacity-50' : ''}`}>
      <div className="flex items-center gap-3 flex-1">
        <div>
          <p className="text-sm font-medium">{rule.name}</p>
          <p className="text-xs text-muted">
            {FREQUENCY_LABELS[rule.frequency]} &middot; Day {rule.dayOfMonth}
            {rule.bankAccount && ` &middot; ${rule.bankAccount.name}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Badge variant="default">{rule.category}</Badge>
        <span className={`text-sm font-semibold ${rule.type === 'INCOME' ? 'text-positive' : 'text-negative'}`}>
          {rule.type === 'INCOME' ? '+' : '-'}{formatCurrency(rule.amount)}
        </span>
        <button
          onClick={() => onToggle(rule)}
          className="p-1.5 rounded-lg hover:bg-navy-700 transition-colors"
          title={rule.isActive ? 'Pause' : 'Activate'}
        >
          {rule.isActive ? <Pause size={14} className="text-muted" /> : <Play size={14} className="text-positive" />}
        </button>
      </div>
    </div>
  );
}
