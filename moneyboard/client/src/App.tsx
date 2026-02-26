import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Sidebar } from './components/layout/Sidebar';
import { LoginPage } from './pages/Auth/LoginPage';
import { RegisterPage } from './pages/Auth/RegisterPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { AccountsPage } from './pages/Accounts/AccountsPage';
import { AccountDetailPage } from './pages/Accounts/AccountDetailPage';
import { RecurringPage } from './pages/Recurring/RecurringPage';
import { InvestmentsPage } from './pages/Investments/InvestmentsPage';
import { SavingsPage } from './pages/Savings/SavingsPage';
import { DividendsBonusesPage } from './pages/DividendsBonuses/DividendsBonusesPage';
import { InsightsPage } from './pages/Insights/InsightsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { Skeleton } from './components/ui/Skeleton';

function AppLayout() {
  return (
    <div className="flex h-screen">
      <Sidebar />
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/accounts" element={<AccountsPage />} />
        <Route path="/accounts/:id" element={<AccountDetailPage />} />
        <Route path="/recurring" element={<RecurringPage />} />
        <Route path="/investments" element={<InvestmentsPage />} />
        <Route path="/savings" element={<SavingsPage />} />
        <Route path="/dividends" element={<DividendsBonusesPage />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center space-y-4">
        <div className="text-2xl font-bold"><span className="text-accent">Money</span>Board</div>
        <Skeleton className="h-2 w-32 mx-auto" />
      </div>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" /> : <RegisterPage />} />
      <Route path="/*" element={user ? <AppLayout /> : <Navigate to="/login" />} />
    </Routes>
  );
}
