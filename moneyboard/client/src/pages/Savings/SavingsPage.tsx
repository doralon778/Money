import { useState } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useApi } from '../../hooks/useApi';
import { formatCurrency, formatPercent } from '../../lib/formatCurrency';
import type { LongTermSaving } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { differenceInYears, differenceInMonths, addYears } from 'date-fns';
import { format } from 'date-fns';
import { Plus, PiggyBank, GraduationCap, RefreshCw } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export function SavingsPage() {
  const { data: savings, loading, refetch } = useApi<LongTermSaving[]>('/savings');
  const [showModal, setShowModal] = useState(false);
  const [updateModal, setUpdateModal] = useState<string | null>(null);
  const [newValue, setNewValue] = useState('');

  const [form, setForm] = useState({
    type: 'HISHTALMUT',
    providerName: '',
    currentValue: '',
    monthlyContribution: '',
    employerContribution: '',
    totalDeposited: '',
    startDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/savings', {
        ...form,
        currentValue: Math.round(parseFloat(form.currentValue) * 100),
        monthlyContribution: Math.round(parseFloat(form.monthlyContribution) * 100),
        employerContribution: Math.round(parseFloat(form.employerContribution || '0') * 100),
        totalDeposited: Math.round(parseFloat(form.totalDeposited) * 100),
      });
      toast.success('Saving added');
      setShowModal(false);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create saving');
    }
  };

  const handleUpdateValue = async () => {
    if (!updateModal || !newValue) return;
    try {
      await api.post(`/savings/${updateModal}/update-value`, {
        value: Math.round(parseFloat(newValue) * 100),
      });
      toast.success('Value updated');
      setUpdateModal(null);
      setNewValue('');
      refetch();
    } catch (err: any) {
      toast.error('Failed to update value');
    }
  };

  const totalSavings = savings?.reduce((sum, s) => sum + s.currentValue, 0) || 0;

  return (
    <PageContainer
      title="Long-Term Savings"
      subtitle={`Gemel & Hishtalmut | Total: ${formatCurrency(totalSavings)}`}
      action={
        <Button onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Fund
        </Button>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : !savings || savings.length === 0 ? (
        <EmptyState
          icon={<PiggyBank size={48} />}
          title="No savings tracked"
          description="Add your Gemel and Hishtalmut funds to track their growth."
          action={<Button onClick={() => setShowModal(true)}><Plus size={14} /> Add Fund</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {savings.map((saving) => {
            const returnPct = saving.totalDeposited > 0
              ? ((saving.currentValue - saving.totalDeposited) / saving.totalDeposited) * 100
              : 0;
            const yearsActive = differenceInYears(new Date(), new Date(saving.startDate));
            const isVested = saving.type === 'HISHTALMUT' && yearsActive >= 6;
            const vestingDate = addYears(new Date(saving.startDate), 6);

            const chartData = (saving.valueUpdates || [])
              .slice()
              .reverse()
              .map((u) => ({
                date: format(new Date(u.date), 'MMM yy'),
                value: u.value / 100,
              }));

            return (
              <Card key={saving.id}>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      {saving.type === 'HISHTALMUT' ? (
                        <GraduationCap size={18} className="text-accent" />
                      ) : (
                        <PiggyBank size={18} className="text-purple-400" />
                      )}
                      <Badge variant={saving.type === 'HISHTALMUT' ? 'info' : 'warning'}>
                        {saving.type === 'HISHTALMUT' ? 'Keren Hishtalmut' : 'Gemel'}
                      </Badge>
                    </div>
                    <h3 className="text-lg font-semibold">{saving.providerName}</h3>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { setUpdateModal(saving.id); setNewValue(''); }}>
                    <RefreshCw size={14} /> Update
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-xs text-muted">Current Value</p>
                    <p className="text-2xl font-bold">{formatCurrency(saving.currentValue)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Total Deposited</p>
                    <p className="text-lg font-semibold text-muted">{formatCurrency(saving.totalDeposited)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Return</p>
                    <p className={`text-lg font-semibold ${returnPct >= 0 ? 'text-positive' : 'text-negative'}`}>
                      {formatPercent(returnPct)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Monthly Contribution</p>
                    <p className="text-sm font-medium">
                      {formatCurrency(saving.monthlyContribution)}
                      {saving.employerContribution > 0 && (
                        <span className="text-muted"> + {formatCurrency(saving.employerContribution)}</span>
                      )}
                    </p>
                  </div>
                </div>

                {saving.type === 'HISHTALMUT' && (
                  <div className="p-3 rounded-lg bg-navy-700/30 mb-4">
                    <p className="text-xs text-muted mb-1">Vesting Status</p>
                    {isVested ? (
                      <Badge variant="success">Fully Vested</Badge>
                    ) : (
                      <div>
                        <Badge variant="warning">Not Yet Vested</Badge>
                        <p className="text-xs text-muted mt-1">
                          Vests on {format(vestingDate, 'MMM d, yyyy')} ({6 - yearsActive} years remaining)
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {chartData.length > 1 && (
                  <div className="h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="date" stroke="#94A3B8" fontSize={10} />
                        <YAxis stroke="#94A3B8" fontSize={10} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', color: '#fff' }}
                          formatter={(value: number) => [`₪${value.toLocaleString()}`, 'Value']}
                        />
                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke={saving.type === 'HISHTALMUT' ? '#06B6D4' : '#8B5CF6'}
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-navy-700/50">
                  <p className="text-xs text-muted">
                    Started {format(new Date(saving.startDate), 'MMM yyyy')} &middot; {yearsActive} years active
                  </p>
                  <button
                    disabled
                    className="mt-2 text-xs text-navy-600 cursor-not-allowed"
                    title="Coming soon"
                  >
                    Connect to provider (Coming soon)
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Update Value Modal */}
      <Modal isOpen={!!updateModal} onClose={() => setUpdateModal(null)} title="Update Current Value">
        <div className="space-y-4">
          <Input
            label="New Value (₪)"
            type="number"
            step="0.01"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="e.g., 185000"
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setUpdateModal(null)}>Cancel</Button>
            <Button onClick={handleUpdateValue}>Update</Button>
          </div>
        </div>
      </Modal>

      {/* Create Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Savings Fund">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} options={[{ value: 'HISHTALMUT', label: 'Keren Hishtalmut' }, { value: 'GEMEL', label: 'Gemel' }]} />
          <Input label="Provider Name" value={form.providerName} onChange={(e) => setForm({ ...form, providerName: e.target.value })} placeholder="e.g., Menora Mivtachim" required />
          <Input label="Current Value (₪)" type="number" step="0.01" value={form.currentValue} onChange={(e) => setForm({ ...form, currentValue: e.target.value })} required />
          <Input label="Total Deposited (₪)" type="number" step="0.01" value={form.totalDeposited} onChange={(e) => setForm({ ...form, totalDeposited: e.target.value })} required />
          <Input label="Monthly Contribution (₪)" type="number" step="0.01" value={form.monthlyContribution} onChange={(e) => setForm({ ...form, monthlyContribution: e.target.value })} required />
          <Input label="Employer Contribution (₪)" type="number" step="0.01" value={form.employerContribution} onChange={(e) => setForm({ ...form, employerContribution: e.target.value })} />
          <Input label="Start Date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Add Fund</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
