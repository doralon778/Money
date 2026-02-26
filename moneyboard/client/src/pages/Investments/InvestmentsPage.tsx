import { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useApi } from '../../hooks/useApi';
import { formatCurrency, formatPercent, getAmountColor } from '../../lib/formatCurrency';
import type { Investment } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { Plus, TrendingUp, TrendingDown, RefreshCw, Camera } from 'lucide-react';

export function InvestmentsPage() {
  const { data: investments, loading, refetch } = useApi<Investment[]>('/investments');
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [pricesLoading, setPricesLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    ticker: '',
    name: '',
    exchange: 'NASDAQ',
    quantity: '',
    avgBuyPrice: '',
    currency: 'USD',
    purchaseDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const fetchPrices = async () => {
    setPricesLoading(true);
    try {
      const res = await api.get('/investments/prices');
      setPrices(res.data);
    } catch {
      toast.error('Failed to fetch prices');
    } finally {
      setPricesLoading(false);
    }
  };

  useEffect(() => {
    if (investments && investments.length > 0) {
      fetchPrices();
    }
  }, [investments]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/investments', {
        ...form,
        quantity: parseFloat(form.quantity),
        avgBuyPrice: Math.round(parseFloat(form.avgBuyPrice) * 100),
      });
      toast.success('Investment added');
      setShowModal(false);
      setForm({ ticker: '', name: '', exchange: 'NASDAQ', quantity: '', avgBuyPrice: '', currency: 'USD', purchaseDate: new Date().toISOString().split('T')[0], notes: '' });
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to add investment');
    }
  };

  const takeSnapshot = async () => {
    try {
      await api.post('/investments/snapshot');
      toast.success('Portfolio snapshot saved');
    } catch {
      toast.error('Failed to save snapshot');
    }
  };

  // Calculate portfolio summary
  let totalInvested = 0;
  let totalCurrentValue = 0;
  const holdings = (investments || []).map((inv) => {
    const currentPrice = prices[inv.ticker] || inv.avgBuyPrice / 100;
    const invested = inv.quantity * (inv.avgBuyPrice / 100);
    const current = inv.quantity * currentPrice;
    const pnl = current - invested;
    const pnlPercent = invested > 0 ? (pnl / invested) * 100 : 0;
    totalInvested += invested;
    totalCurrentValue += current;
    return { ...inv, currentPrice, invested, current, pnl, pnlPercent };
  });

  const totalPnl = totalCurrentValue - totalInvested;
  const totalPnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

  return (
    <PageContainer
      title="Investments"
      subtitle="Stock portfolio overview"
      action={
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={fetchPrices} disabled={pricesLoading}>
            <RefreshCw size={14} className={pricesLoading ? 'animate-spin' : ''} /> Refresh Prices
          </Button>
          <Button variant="secondary" size="sm" onClick={takeSnapshot}>
            <Camera size={14} /> Snapshot
          </Button>
          <Button onClick={() => setShowModal(true)}>
            <Plus size={16} /> Add Investment
          </Button>
        </div>
      }
    >
      {/* Portfolio Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardTitle>Total Invested</CardTitle>
          <p className="text-2xl font-bold mt-2">${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
        </Card>
        <Card>
          <CardTitle>Current Value</CardTitle>
          <p className="text-2xl font-bold mt-2">${totalCurrentValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
        </Card>
        <Card>
          <CardTitle>Total P&L</CardTitle>
          <p className={`text-2xl font-bold mt-2 ${totalPnl >= 0 ? 'text-positive' : 'text-negative'}`}>
            {totalPnl >= 0 ? '+' : ''}${totalPnl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </Card>
        <Card>
          <CardTitle>Return</CardTitle>
          <p className={`text-2xl font-bold mt-2 ${totalPnlPercent >= 0 ? 'text-positive' : 'text-negative'}`}>
            {formatPercent(totalPnlPercent)}
          </p>
        </Card>
      </div>

      {/* Holdings */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => <CardSkeleton key={i} />)}
        </div>
      ) : holdings.length === 0 ? (
        <EmptyState
          icon={<TrendingUp size={48} />}
          title="No investments"
          description="Add your stock holdings to track your portfolio."
          action={<Button onClick={() => setShowModal(true)}><Plus size={14} /> Add Investment</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {holdings.map((h) => {
            const weight = totalCurrentValue > 0 ? (h.current / totalCurrentValue) * 100 : 0;
            return (
              <Card key={h.id}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold">{h.ticker}</h3>
                      <Badge variant="info">{h.exchange}</Badge>
                    </div>
                    <p className="text-xs text-muted">{h.name}</p>
                  </div>
                  <div className={`flex items-center gap-1 ${h.pnl >= 0 ? 'text-positive' : 'text-negative'}`}>
                    {h.pnl >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    <span className="text-sm font-medium">{formatPercent(h.pnlPercent)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted">Shares</p>
                    <p className="font-medium">{h.quantity}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Avg Price</p>
                    <p className="font-medium">{h.currency === 'USD' ? '$' : '₪'}{(h.avgBuyPrice / 100).toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Current Price</p>
                    <p className="font-medium">{h.currency === 'USD' ? '$' : '₪'}{h.currentPrice.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">P&L</p>
                    <p className={`font-medium ${h.pnl >= 0 ? 'text-positive' : 'text-negative'}`}>
                      {h.pnl >= 0 ? '+' : ''}{h.currency === 'USD' ? '$' : '₪'}{h.pnl.toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-navy-700/50 flex justify-between text-xs text-muted">
                  <span>Value: {h.currency === 'USD' ? '$' : '₪'}{h.current.toFixed(2)}</span>
                  <span>Weight: {weight.toFixed(1)}%</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Investment">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Ticker" value={form.ticker} onChange={(e) => setForm({ ...form, ticker: e.target.value.toUpperCase() })} placeholder="AAPL" required />
          <Input label="Company Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Apple Inc." required />
          <Select label="Exchange" value={form.exchange} onChange={(e) => setForm({ ...form, exchange: e.target.value })} options={[{ value: 'NASDAQ', label: 'NASDAQ' }, { value: 'NYSE', label: 'NYSE' }, { value: 'TASE', label: 'TASE' }]} />
          <Input label="Shares" type="number" step="0.01" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="10" required />
          <Input label="Average Buy Price" type="number" step="0.01" value={form.avgBuyPrice} onChange={(e) => setForm({ ...form, avgBuyPrice: e.target.value })} placeholder="150.00" required />
          <Select label="Currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} options={[{ value: 'USD', label: 'USD ($)' }, { value: 'ILS', label: 'ILS (₪)' }]} />
          <Input label="Purchase Date" type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} required />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Add Investment</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
