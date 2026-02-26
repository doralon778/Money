import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useApi } from '../../hooks/useApi';
import { formatCurrency } from '../../lib/formatCurrency';
import { OWNER_LABELS, OWNER_COLORS } from '../../lib/constants';
import type { BankAccount } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { Plus, Building2 } from 'lucide-react';

export function AccountsPage() {
  const { data: accounts, loading, refetch } = useApi<BankAccount[]>('/accounts');
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    owner: 'ME',
    currency: 'ILS',
    currentBalance: '',
    color: '#06B6D4',
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/accounts', {
        ...form,
        currentBalance: Math.round(parseFloat(form.currentBalance) * 100),
      });
      toast.success('Account created');
      setShowModal(false);
      setForm({ name: '', owner: 'ME', currency: 'ILS', currentBalance: '', color: '#06B6D4' });
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create account');
    }
  };

  const totalBalance = accounts?.reduce((sum, a) => sum + a.currentBalance, 0) || 0;

  return (
    <PageContainer
      title="Bank Accounts"
      subtitle={`Total: ${formatCurrency(totalBalance)}`}
      action={
        <Button onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Account
        </Button>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <CardSkeleton key={i} />)}
        </div>
      ) : !accounts || accounts.length === 0 ? (
        <EmptyState
          icon={<Building2 size={48} />}
          title="No accounts yet"
          description="Add your bank accounts to start tracking your finances."
          action={<Button onClick={() => setShowModal(true)}><Plus size={14} /> Add Account</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((account) => (
            <Card
              key={account.id}
              onClick={() => navigate(`/accounts/${account.id}`)}
              className="relative overflow-hidden"
            >
              <div
                className="absolute top-0 left-0 w-1 h-full"
                style={{ backgroundColor: account.color }}
              />
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">{account.name}</h3>
                <Badge className={OWNER_COLORS[account.owner]}>
                  {OWNER_LABELS[account.owner]}
                </Badge>
              </div>
              <p className="text-3xl font-bold mb-2">
                {formatCurrency(account.currentBalance, account.currency)}
              </p>
              <p className="text-xs text-muted">
                {account.isActive ? 'Active' : 'Inactive'} &middot; {account.currency}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Bank Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Account Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Dor - Leumi"
            required
          />
          <Select
            label="Owner"
            value={form.owner}
            onChange={(e) => setForm({ ...form, owner: e.target.value })}
            options={[
              { value: 'ME', label: 'Me' },
              { value: 'PARTNER', label: 'Partner' },
              { value: 'JOINT', label: 'Joint' },
            ]}
          />
          <Select
            label="Currency"
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            options={[
              { value: 'ILS', label: 'ILS (₪)' },
              { value: 'USD', label: 'USD ($)' },
            ]}
          />
          <Input
            label="Current Balance"
            type="number"
            step="0.01"
            value={form.currentBalance}
            onChange={(e) => setForm({ ...form, currentBalance: e.target.value })}
            placeholder="0.00"
            required
          />
          <Input
            label="Color"
            type="color"
            value={form.color}
            onChange={(e) => setForm({ ...form, color: e.target.value })}
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Create Account</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
