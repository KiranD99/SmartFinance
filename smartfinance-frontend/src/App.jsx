import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar/Sidebar';
import Navbar from './components/Navbar/Navbar';
import Dashboard from './pages/Dashboard'; // <-- use Dashboard page
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Goals from './pages/Goals';
import Rentals from './pages/Rentals';
import Investments from './components/Investments/Investments';
import Loans from './components/Loans/Loans';
import Subscriptions from './components/Subscriptions/Subscriptions';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app-container">
        <Sidebar />
        <div className="main-content">
          <Navbar />
          <div className="page-content">
            <Routes>
          <Route path="/" element={<Navigate to="/dashboard" />} />
  <Route path="/dashboard" element={<Dashboard />} />
  <Route path="/accounts" element={<Accounts />} />
  <Route path="/transactions" element={<Transactions />} />
  <Route path="/goals" element={<Goals />} />
  <Route path="/investments" element={<Investments />} />
  <Route path="/loans" element={<Loans />} />
  <Route path="/subscriptions" element={<Subscriptions />} />
  <Route path="/rentals" element={<Rentals />} />
</Routes>
          </div>
        </div>
      </div>
    </Router>
  );
}

export default App;
