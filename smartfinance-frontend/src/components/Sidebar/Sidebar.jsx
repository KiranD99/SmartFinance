import React from "react";
import { Link } from "react-router-dom";
import { FaPiggyBank, FaChartPie, FaWallet, FaCoins } from "react-icons/fa";
import "./Sidebar.css";

const Sidebar = () => {
  return (
    <div className="sidebar">
      {/* Logo */}
      <div className="sidebar-header">
        <FaPiggyBank className="sidebar-logo" />
        <div>
          <h2 className="sidebar-title">SmartFinance</h2>
          <span className="sidebar-subtitle">(Personal Finance)</span>
        </div>
      </div>

      {/* Finance Section */}
      <div className="sidebar-section">
        <h3 className="sidebar-section-title">Finance</h3>
        <nav className="sidebar-nav">
          <Link to="/dashboard" className="sidebar-btn"><FaChartPie className="icon" /> Dashboard</Link>
          <Link to="/accounts" className="sidebar-btn"><FaWallet className="icon" /> Accounts</Link>
          <Link to="/transactions" className="sidebar-btn"><FaChartPie className="icon" /> Transactions</Link>
          <Link to="/goals" className="sidebar-btn"><FaChartPie className="icon" /> Goals</Link>
          <Link to="/investments" className="sidebar-btn"><FaChartPie className="icon" /> Investments</Link>
          <Link to="/loans" className="sidebar-btn"><FaChartPie className="icon" /> Loans &amp; EMIs</Link>
          <Link to="/subscriptions" className="sidebar-btn"><FaChartPie className="icon" /> Subscriptions</Link>
          <Link to="/rentals" className="sidebar-btn"><FaChartPie className="icon" /> Rentals</Link>
        </nav>
      </div>

    </div>
  );
};

export default Sidebar;
