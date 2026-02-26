import { useState } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useApi } from '../../hooks/useApi';
import { formatCurrency } from '../../lib/formatCurrency';
import type { Dividend, AnnualBonus } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { Plus, Gift, DollarSign, Award } from 'lucide-react';

export function DividendsBonusesPage() {
  const [activeTab, setActiveTab] = useState<'dividends' | 'bonuses'>('dividends');
  const { data: dividends, loading: divLoading, refetch: refetchDividends } = useApi<Dividend[]>('/dividends');
  const { data: bonuses, loading: bonusLoading, refetch: refetchBonuses } = useApi<AnnualBonus[]>('/bonuses');
  const [showDivModal, setShowDivModal] = useState(false);
  const [showBonusModal, setShowBonusModal] = useState(false);

  const [divForm, setDivForm] = useState({
    source: '',
    grossAmount: '',
    taxAmount: '',
    netAmount: '',
    currency: 'USD',
    paymentDate: new Date().toISOString().split('T')[0],
    year: new Date().getFullYear().toString(),
    notes: '',
  });

  const [bonusForm, setBonusForm] = useState({
    source: '',
    grossAmount: '',
    taxAmount: '',
    netAmount: '',
    expectedDate: '',
    year: new Date().getFullYear().toString(),
    status: 'EXPECTED',
    notes: '',
  });

  const handleCreateDividend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/dividends', {
        ...divForm,
        grossAmount: Math.round(parseFloat(divForm.grossAmount) * 100),
        taxAmount: Math.round(parseFloat(divForm.taxAmount) * 100),
        netAmount: Math.round(parseFloat(divForm.netAmount) * 100),
        year: parseInt(divForm.year),
      });
      toast.success('Dividend added');
      setShowDivModal(false);
      refetchDividends();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to add dividend');
    }
  };

  const handleCreateBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/bonuses', {
        ...bonusForm,
        grossAmount: Math.round(parseFloat(bonusForm.grossAmount) * 100),
        taxAmount: Math.round(parseFloat(bonusForm.taxAmount) * 100),
        netAmount: Math.round(parseFloat(bonusForm.netAmount) * 100),
        year: parseInt(bonusForm.year),
      });
      toast.success('Bonus added');
      setShowBonusModal(false);
      refetchBonuses();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to add bonus');
    }
  };

  const totalDivNet = dividends?.reduce((sum, d) => sum + d.netAmount, 0) || 0;
  const totalBonusNet = bonuses?.reduce((sum, b) => sum + b.netAmount, 0) || 0;

  return (
    <PageContainer title="Dividends & Bonuses" subtitle="Track your extra income">
      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('dividends')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'dividends' ? 'bg-accent/10 text-accent' : 'text-muted hover:text-white hover:bg-navy-700'
          }`}
        >
          <DollarSign size={14} className="inline mr-1" /> Dividends
        </button>
        <button
          onClick={() => setActiveTab('bonuses')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'bonuses' ? 'bg-accent/10 text-accent' : 'text-muted hover:text-white hover:bg-navy-700'
          }`}
        >
          <Award size={14} className="inline mr-1" /> Bonuses
        </button>
      </div>

      {activeTab === 'dividends' ? (
        <>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted">
              Total Net: <span className="text-positive font-semibold">{formatCurrency(totalDivNet, 'USD')}</span>
            </p>
            <Button size="sm" onClick={() => setShowDivModal(true)}>
              <Plus size={14} /> Add Dividend
            </Button>
          </div>

          <Card>
            {divLoading ? (
              <TableSkeleton />
            ) : !dividends || dividends.length === 0 ? (
              <EmptyState
                icon={<DollarSign size={40} />}
                title="No dividends"
                description="Track dividend payments from your investments."
              />
            ) : (
              <div className="divide-y divide-navy-700/50">
                {dividends.map((div) => (
                  <div key={div.id} className="flex items-center justify-between py-3 px-1">
                    <div>
                      <p className="text-sm font-medium">{div.source}</p>
                      <p className="text-xs text-muted">
                        {format(new Date(div.paymentDate), 'MMM d, yyyy')} &middot; {div.year}
                        {div.investment && ` &middot; ${div.investment.ticker}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted">
                        Gross: {formatCurrency(div.grossAmount, div.currency)}
                      </p>
                      <p className="text-xs text-negative">
                        Tax: -{formatCurrency(div.taxAmount, div.currency)}
                      </p>
                      <p className="text-sm font-semibold text-positive">
                        Net: {formatCurrency(div.netAmount, div.currency)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted">
              Total Net Bonuses: <span className="text-positive font-semibold">{formatCurrency(totalBonusNet)}</span>
            </p>
            <Button size="sm" onClick={() => setShowBonusModal(true)}>
              <Plus size={14} /> Add Bonus
            </Button>
          </div>

          <Card>
            {bonusLoading ? (
              <TableSkeleton />
            ) : !bonuses || bonuses.length === 0 ? (
              <EmptyState
                icon={<Award size={40} />}
                title="No bonuses"
                description="Track annual bonuses and extra payments."
              />
            ) : (
              <div className="divide-y divide-navy-700/50">
                {bonuses.map((bonus) => (
                  <div key={bonus.id} className="flex items-center justify-between py-3 px-1">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{bonus.source}</p>
                        <Badge variant={bonus.status === 'RECEIVED' ? 'success' : 'warning'}>
                          {bonus.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted">
                        Year {bonus.year} &middot; Expected {format(new Date(bonus.expectedDate), 'MMM yyyy')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted">Gross: {formatCurrency(bonus.grossAmount)}</p>
                      <p className="text-sm font-semibold text-positive">Net: {formatCurrency(bonus.netAmount)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {/* Dividend Modal */}
      <Modal isOpen={showDivModal} onClose={() => setShowDivModal(false)} title="Add Dividend">
        <form onSubmit={handleCreateDividend} className="space-y-4">
          <Input label="Source" value={divForm.source} onChange={(e) => setDivForm({ ...divForm, source: e.target.value })} placeholder="AAPL Dividend" required />
          <Input label="Gross Amount" type="number" step="0.01" value={divForm.grossAmount} onChange={(e) => setDivForm({ ...divForm, grossAmount: e.target.value })} required />
          <Input label="Tax Withheld" type="number" step="0.01" value={divForm.taxAmount} onChange={(e) => setDivForm({ ...divForm, taxAmount: e.target.value })} required />
          <Input label="Net Amount" type="number" step="0.01" value={divForm.netAmount} onChange={(e) => setDivForm({ ...divForm, netAmount: e.target.value })} required />
          <Select label="Currency" value={divForm.currency} onChange={(e) => setDivForm({ ...divForm, currency: e.target.value })} options={[{ value: 'USD', label: 'USD ($)' }, { value: 'ILS', label: 'ILS (₪)' }]} />
          <Input label="Payment Date" type="date" value={divForm.paymentDate} onChange={(e) => setDivForm({ ...divForm, paymentDate: e.target.value })} required />
          <Input label="Year" type="number" value={divForm.year} onChange={(e) => setDivForm({ ...divForm, year: e.target.value })} required />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowDivModal(false)}>Cancel</Button>
            <Button type="submit">Add Dividend</Button>
          </div>
        </form>
      </Modal>

      {/* Bonus Modal */}
      <Modal isOpen={showBonusModal} onClose={() => setShowBonusModal(false)} title="Add Bonus">
        <form onSubmit={handleCreateBonus} className="space-y-4">
          <Input label="Source" value={bonusForm.source} onChange={(e) => setBonusForm({ ...bonusForm, source: e.target.value })} placeholder="Annual Bonus" required />
          <Input label="Gross Amount (₪)" type="number" step="0.01" value={bonusForm.grossAmount} onChange={(e) => setBonusForm({ ...bonusForm, grossAmount: e.target.value })} required />
          <Input label="Tax Amount (₪)" type="number" step="0.01" value={bonusForm.taxAmount} onChange={(e) => setBonusForm({ ...bonusForm, taxAmount: e.target.value })} required />
          <Input label="Net Amount (₪)" type="number" step="0.01" value={bonusForm.netAmount} onChange={(e) => setBonusForm({ ...bonusForm, netAmount: e.target.value })} required />
          <Input label="Expected Date" type="date" value={bonusForm.expectedDate} onChange={(e) => setBonusForm({ ...bonusForm, expectedDate: e.target.value })} required />
          <Input label="Year" type="number" value={bonusForm.year} onChange={(e) => setBonusForm({ ...bonusForm, year: e.target.value })} required />
          <Select label="Status" value={bonusForm.status} onChange={(e) => setBonusForm({ ...bonusForm, status: e.target.value })} options={[{ value: 'EXPECTED', label: 'Expected' }, { value: 'RECEIVED', label: 'Received' }]} />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowBonusModal(false)}>Cancel</Button>
            <Button type="submit">Add Bonus</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
