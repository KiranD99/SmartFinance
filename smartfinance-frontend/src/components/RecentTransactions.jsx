import TransactionItem from "./TransactionItem";
import "./RecentTransactions.css";

const RecentTransactions = ({ transactions, onDelete }) => {
  return (
    <div className="recent-transactions-card">
      <h3>Recent Transactions</h3>

      <div className="transactions-scroll">
        {transactions.length === 0 ? (
          <p className="empty">No transactions</p>
        ) : (
          transactions.map((tx) => (
            <TransactionItem
              key={tx.id}
              transaction={tx}
              onDelete={onDelete}
              showDelete={false}
            />
          ))
        )}
      </div>
    </div>
  );
};

export default RecentTransactions;
