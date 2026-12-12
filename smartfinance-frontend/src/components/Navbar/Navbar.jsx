import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaUserCircle, FaSignOutAlt } from "react-icons/fa";
import { useAuth } from "../../auth/useAuth";
import { displayName, initials } from "../../utils/user";
import "./Navbar.css";

// Short, general money habits. One is shown per day (rotates by day of year).
const TIPS = [
  "Pay yourself first: move money to savings the day your income arrives, then spend what's left.",
  "A simple split to start with: 50% needs, 30% wants, 20% savings and debt repayment.",
  "Build an emergency fund of 3-6 months of expenses before taking on bigger risks.",
  "Check your subscriptions every few months - cancel what you haven't used in 30 days.",
  "Before taking an EMI, compare the total amount you'll pay, not just the monthly figure.",
  "Pay the full credit card bill every month. Paying only the minimum due piles up interest fast.",
  "Small, regular investments (like a monthly SIP) beat waiting for the 'right time' to invest.",
  "Write down a goal and a date. A target with a deadline is far easier to save for.",
  "Review your spending once a week - five minutes is enough to catch leaks early.",
  "Pay off your highest-interest debt first; it usually costs you more than savings can earn.",
  "No-cost EMIs often hide a processing fee or a higher price. Always check the total cost.",
  "Wait 24 hours before any non-essential purchase over a few thousand rupees.",
  "Raise your savings by a small amount whenever your income goes up.",
  "Keep a health and term insurance cover - one emergency shouldn't wipe out your savings.",
  "Automate bills and savings so the important things happen without needing willpower.",
  "Track small daily expenses too - chai, snacks and delivery fees add up over a month.",
  "Don't put all your savings in one place; spread them across different kinds of assets.",
  "Rent vs buy: compare the full yearly cost, including deposit, maintenance and interest.",
  "Know your net worth: what you own minus what you owe. Check it every few months.",
  "Treat a windfall (bonus, gift) as a goal booster - save most of it before spending any.",
];

const greeting = (hour) => {
  if (hour < 5) return { text: "Working late", emoji: "🌙" };
  if (hour < 12) return { text: "Good morning", emoji: "☀️" };
  if (hour < 17) return { text: "Good afternoon", emoji: "🌤️" };
  if (hour < 21) return { text: "Good evening", emoji: "🌇" };
  return { text: "Good night", emoji: "🌙" };
};

const Navbar = () => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  // close the menu on outside click or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !menuRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const now = new Date();
  const { text, emoji } = greeting(now.getHours());
  const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const tip = TIPS[dayOfYear % TIPS.length];
  const dateText = now.toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <header className="navbar">
      <div className="navbar-welcome">
        <h2>
          {text}, <span className="navbar-name">{displayName(user)}</span>{" "}
          <span className="navbar-emoji" role="img" aria-label="greeting">{emoji}</span>
        </h2>
        <p className="navbar-date">{dateText}</p>
      </div>

      <div className="navbar-tip">
        <span className="navbar-tip-icon" role="img" aria-label="tip">💡</span>
        <p>
          <span className="navbar-tip-title">Tip:</span> {tip}
        </p>
      </div>

      <div className="navbar-user" ref={menuRef}>
        <button className="navbar-avatar" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} title={user.username}>
          {initials(user)}
        </button>
        {open && (
          <div className="navbar-menu" role="menu">
            <div className="navbar-menu-head">
              <b>{displayName(user)}</b>
              <small>{user.email}</small>
            </div>
            <Link to="/account" role="menuitem" onClick={() => setOpen(false)}><FaUserCircle /> My account</Link>
            <button role="menuitem" onClick={logout}><FaSignOutAlt /> Sign out</button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
