import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
import { OWNER_LABELS, OWNER_COLORS } from '../../lib/constants';
import type { BankAccount, Transaction } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ArrowLeft, Plus, ArrowUpRight, ArrowDownRight, Receipt } from 'lucide-react';

export function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: account, loading: accountLoading } = useApi<BankAccount>(`/accounts/${id}`);
  const { data: transactions, loading: txLoading, refetch } = useApi<Transaction[]>(`/accounts/${id}/transactions`);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    amount: '',
    type: 'EXPENSE',
    category: '',
    description: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/transactions', {
        bankAccountId: id,
        amount: Math.round(parseFloat(form.amount) * 100),
        type: form.type,
        category: form.category,
        description: form.description,
        date: form.date,
      });
      toast.success('Transaction added');
      setShowModal(false);
      setForm({ amount: '', type: 'EXPENSE', category: '', description: '', date: format(new Date(), 'yyyy-MM-dd') });
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to add transaction');
    }
  };

  if (accountLoading) {
    return (
      <PageContainer title="Account">
        <CardSkeleton />
        <div className="mt-6"><TableSkeleton /></div>
      </PageContainer>
    );
  }

  if (!account) return <PageContainer title="Account not found"><p>Account not found</p></PageContainer>;

  return (
    <PageContainer
      title={account.name}
      subtitle={`${OWNER_LABELS[account.owner]} account`}
      action={
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/accounts')}>
            <ArrowLeft size={14} /> Back
          </Button>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus size={14} /> Add Transaction
          </Button>
        </div>
      }
    >
      <Card className="mb-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: account.color }} />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted mb-1">Current Balance</p>
            <p className="text-4xl font-bold">{formatCurrency(account.currentBalance, account.currency)}</p>
          </div>
          <Badge className={OWNER_COLORS[account.owner]}>{OWNER_LABELS[account.owner]}</Badge>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <span className="text-xs text-muted">{transactions?.length || 0} transactions</span>
        </CardHeader>

        {txLoading ? (
          <TableSkeleton />
        ) : !transactions || transactions.length === 0 ? (
          <EmptyState
            icon={<Receipt size={40} />}
            title="No transactions"
            description="Start by adding your first transaction."
          />
        ) : (
          <div className="divide-y divide-navy-700/50">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3 px-1">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${tx.type === 'INCOME' ? 'bg-positive/10' : 'bg-negative/10'}`}>
                    {tx.type === 'INCOME' ? (
                      <ArrowUpRight size={16} className="text-positive" />
                    ) : (
                      <ArrowDownRight size={16} className="text-negative" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx.description || tx.category}</p>
                    <p className="text-xs text-muted">
                      {format(new Date(tx.date), 'MMM d, yyyy')} &middot; {tx.category}
                      {tx.isRecurring && ' (recurring)'}
                    </p>
                  </div>
                </div>
                <span className={`text-sm font-semibold ${tx.type === 'INCOME' ? 'text-positive' : 'text-negative'}`}>
                  {tx.type === 'INCOME' ? '+' : '-'}{formatCurrency(tx.amount, account.currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Transaction">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            options={[
              { value: 'EXPENSE', label: 'Expense' },
              { value: 'INCOME', label: 'Income' },
              { value: 'TRANSFER', label: 'Transfer' },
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
            placeholder="e.g., Groceries"
            required
          />
          <Input
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Optional description"
          />
          <Input
            label="Date"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            required
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Add Transaction</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
