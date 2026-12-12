// App is INR-only. en-IN gives lakh/crore grouping, e.g. 12,34,567.
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export const formatINR = (value) => inr.format(Number(value) || 0);
