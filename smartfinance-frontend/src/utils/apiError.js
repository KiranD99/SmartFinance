// Turn a DRF error response into one readable sentence.
export const errMsg = (err, fallback = "Something went wrong.") => {
  const d = err?.response?.data;
  if (!d) return fallback;
  if (typeof d === "string") return fallback;
  if (d.error) return d.error;
  if (d.detail) return d.detail;
  return Object.entries(d)
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${[].concat(v).join(" ")}`)
    .join(" ");
};
