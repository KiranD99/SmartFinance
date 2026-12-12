import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar/Sidebar';
import Navbar from './components/Navbar/Navbar';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Goals from './pages/Goals';
import Rentals from './pages/Rentals';
import Assets from './pages/Assets';
import Account from './pages/Account';
import Investments from './components/Investments/Investments';
import Loans from './components/Loans/Loans';
import Subscriptions from './components/Subscriptions/Subscriptions';
import Budgets from './planner/Budgets';
import CreditCards from './planner/CreditCards';
import Insurance from './planner/Insurance';
import Income from './planner/Income';
import Debts from './planner/Debts';
import Tax from './planner/Tax';
import Retirement from './planner/Retirement';
import People from './planner/People';
import Reports from './planner/Reports';
import Login from './auth/Login';
import Register from './auth/Register';
import { AuthProvider } from './auth/AuthProvider';
import { useAuth } from './auth/useAuth';
import './auth/Auth.css';
import './App.css';

// Everything except the login/register pages needs a signed-in user.
const RequireAuth = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="auth-loading">Loading...</div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <Navbar />
        <div className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/investments" element={<Investments />} />
            <Route path="/loans" element={<Loans />} />
            <Route path="/subscriptions" element={<Subscriptions />} />
            <Route path="/rentals" element={<Rentals />} />
            <Route path="/assets" element={<Assets />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/credit-cards" element={<CreditCards />} />
            <Route path="/insurance" element={<Insurance />} />
            <Route path="/income" element={<Income />} />
            <Route path="/debts" element={<Debts />} />
            <Route path="/tax" element={<Tax />} />
            <Route path="/retirement" element={<Retirement />} />
            <Route path="/people" element={<People />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/account" element={<Account />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
