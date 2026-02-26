import { useState } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency } from '../../lib/formatCurrency';
import type { Category, ExchangeRate } from '../../types';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { Sun, Moon, Download, Plus, Trash2, DollarSign, Tag } from 'lucide-react';

export function SettingsPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { data: categories, refetch: refetchCategories } = useApi<Category[]>('/categories');
  const { data: rates, refetch: refetchRates } = useApi<ExchangeRate[]>('/settings/exchange-rates');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [rateValue, setRateValue] = useState('');

  const [catForm, setCatForm] = useState({
    name: '',
    type: 'EXPENSE',
    icon: 'tag',
    color: '#94A3B8',
  });

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/categories', catForm);
      toast.success('Category created');
      setShowCategoryModal(false);
      setCatForm({ name: '', type: 'EXPENSE', icon: 'tag', color: '#94A3B8' });
      refetchCategories();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create category');
    }
  };

  const deleteCategory = async (id: string) => {
    try {
      await api.delete(`/categories/${id}`);
      toast.success('Category deleted');
      refetchCategories();
    } catch {
      toast.error('Failed to delete category');
    }
  };

  const updateRate = async () => {
    if (!rateValue) return;
    try {
      await api.put('/settings/exchange-rates', {
        fromCurrency: 'USD',
        toCurrency: 'ILS',
        rate: parseFloat(rateValue),
      });
      toast.success('Exchange rate updated');
      setRateValue('');
      refetchRates();
    } catch {
      toast.error('Failed to update rate');
    }
  };

  const exportData = () => {
    window.open('/api/v1/settings/export?format=csv', '_blank');
  };

  const usdIlsRate = rates?.find((r) => r.fromCurrency === 'USD' && r.toCurrency === 'ILS');

  return (
    <PageContainer title="Settings" subtitle="Manage your preferences">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted">Name</p>
              <p className="text-sm font-medium">{user?.name}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Email</p>
              <p className="text-sm font-medium">{user?.email}</p>
            </div>
          </div>
        </Card>

        {/* Theme */}
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {theme === 'dark' ? <Moon size={18} className="text-accent" /> : <Sun size={18} className="text-amber-400" />}
              <div>
                <p className="text-sm font-medium">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</p>
                <p className="text-xs text-muted">Toggle theme appearance</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              Switch to {theme === 'dark' ? 'Light' : 'Dark'}
            </Button>
          </div>
        </Card>

        {/* Exchange Rate */}
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <DollarSign size={16} /> Exchange Rates
              </span>
            </CardTitle>
          </CardHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-navy-700/30 rounded-lg">
              <div>
                <p className="text-sm font-medium">USD / ILS</p>
                <p className="text-xs text-muted">Last updated: {usdIlsRate ? new Date(usdIlsRate.updatedAt).toLocaleDateString() : 'Never'}</p>
              </div>
              <p className="text-lg font-bold">{usdIlsRate?.rate.toFixed(4) || '3.6000'}</p>
            </div>
            <div className="flex gap-2">
              <Input
                type="number"
                step="0.0001"
                value={rateValue}
                onChange={(e) => setRateValue(e.target.value)}
                placeholder="New rate (e.g., 3.65)"
                className="flex-1"
              />
              <Button size="sm" onClick={updateRate}>Update</Button>
            </div>
          </div>
        </Card>

        {/* Export */}
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <Download size={16} /> Export Data
              </span>
            </CardTitle>
          </CardHeader>
          <p className="text-sm text-muted mb-3">Download all your transactions as CSV</p>
          <Button variant="secondary" onClick={exportData}>
            <Download size={14} /> Export CSV
          </Button>
        </Card>

        {/* Categories */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <Tag size={16} /> Categories
              </span>
            </CardTitle>
            <Button size="sm" onClick={() => setShowCategoryModal(true)}>
              <Plus size={14} /> Add
            </Button>
          </CardHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {categories?.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-navy-700/30"
              >
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="text-sm">{cat.name}</span>
                  <Badge variant={cat.type === 'INCOME' ? 'success' : 'danger'}>
                    {cat.type}
                  </Badge>
                </div>
                <button
                  onClick={() => deleteCategory(cat.id)}
                  className="p-1 hover:bg-negative/10 rounded transition-colors"
                >
                  <Trash2 size={14} className="text-muted hover:text-negative" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal isOpen={showCategoryModal} onClose={() => setShowCategoryModal(false)} title="Add Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input
            label="Name"
            value={catForm.name}
            onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            placeholder="Category name"
            required
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium text-muted">Type</label>
            <select
              value={catForm.type}
              onChange={(e) => setCatForm({ ...catForm, type: e.target.value })}
              className="w-full px-3 py-2 bg-navy-800 border border-navy-700 rounded-lg text-white focus:outline-none focus:border-accent"
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </select>
          </div>
          <Input
            label="Color"
            type="color"
            value={catForm.color}
            onChange={(e) => setCatForm({ ...catForm, color: e.target.value })}
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" type="button" onClick={() => setShowCategoryModal(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
