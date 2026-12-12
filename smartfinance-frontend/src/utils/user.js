export const initials = (u) => ((u?.first_name || u?.username || "?").trim()[0] || "?").toUpperCase();
export const displayName = (u) => (u?.first_name || u?.username || "there").trim();
