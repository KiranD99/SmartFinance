import { NavLink } from "react-router-dom";
import {
  FaPiggyBank, FaTachometerAlt, FaWallet, FaExchangeAlt, FaMoneyBillWave, FaBalanceScale, FaBullseye,
  FaChartBar, FaFileInvoiceDollar, FaCreditCard, FaRedoAlt, FaKey, FaHandHoldingUsd, FaGem, FaChartLine,
  FaShieldAlt, FaUmbrellaBeach, FaReceipt, FaUsers, FaSignOutAlt,
} from "react-icons/fa";
import { useAuth } from "../../auth/useAuth";
import { displayName, initials } from "../../utils/user";
import "./Sidebar.css";

const SECTIONS = [
  ["Finance", [
    ["/dashboard", "Dashboard", <FaTachometerAlt className="icon" />],
    ["/accounts", "Accounts", <FaWallet className="icon" />],
    ["/transactions", "Transactions", <FaExchangeAlt className="icon" />],
    ["/income", "Income", <FaMoneyBillWave className="icon" />],
    ["/budgets", "Budgets", <FaBalanceScale className="icon" />],
    ["/goals", "Goals", <FaBullseye className="icon" />],
    ["/reports", "Reports", <FaChartBar className="icon" />],
  ]],
  ["Money you owe", [
    ["/loans", "Loans & EMIs", <FaFileInvoiceDollar className="icon" />],
    ["/credit-cards", "Credit Cards", <FaCreditCard className="icon" />],
    ["/subscriptions", "Subscriptions", <FaRedoAlt className="icon" />],
    ["/rentals", "Rentals", <FaKey className="icon" />],
    ["/debts", "Lent & Borrowed", <FaHandHoldingUsd className="icon" />],
  ]],
  ["What you own", [
    ["/assets", "Assets", <FaGem className="icon" />],
    ["/investments", "Investments", <FaChartLine className="icon" />],
    ["/insurance", "Insurance", <FaShieldAlt className="icon" />],
  ]],
  ["Plan ahead", [
    ["/retirement", "Retirement", <FaUmbrellaBeach className="icon" />],
    ["/tax", "Tax", <FaReceipt className="icon" />],
    ["/people", "Family & Shared", <FaUsers className="icon" />],
  ]],
];

const Sidebar = () => {
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <FaPiggyBank className="sidebar-logo" />
        <div>
          <h2 className="sidebar-title">SmartFinance</h2>
          <span className="sidebar-subtitle">Personal Finance</span>
        </div>
      </div>

      <div className="sidebar-scroll">
        {SECTIONS.map(([title, links]) => (
          <div className="sidebar-section" key={title}>
            <h3 className="sidebar-section-title">{title}</h3>
            <nav className="sidebar-nav">
              {links.map(([to, label, icon]) => (
                <NavLink key={to} to={to} className={({ isActive }) => `sidebar-btn${isActive ? " active" : ""}`}>
                  {icon} <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <NavLink to="/account" className={({ isActive }) => `sidebar-user${isActive ? " active" : ""}`} title="My account">
          <span className="sidebar-avatar">{initials(user)}</span>
          <span className="sidebar-user-text">
            <b>{displayName(user)}</b>
            <small>My account</small>
          </span>
        </NavLink>
        <button className="sidebar-signout" onClick={logout} title="Sign out" aria-label="Sign out"><FaSignOutAlt /></button>
      </div>
    </aside>
  );
};

export default Sidebar;
