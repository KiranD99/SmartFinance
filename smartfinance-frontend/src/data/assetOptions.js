export const ASSET_CATEGORIES = [
  ["Land", "Land"],
  ["Property", "House / property"],
  ["Vehicle", "Vehicle"],
  ["Furniture", "Furniture"],
  ["Electronics", "Electronics & appliances"],
  ["Jewellery", "Jewellery / gold"],
  ["Other", "Other"],
];
export const SIZE_UNITS = [
  ["sqft", "sq ft"],
  ["sqm", "sq m"],
  ["cent", "cent"],
  ["acre", "acre"],
  ["guntha", "guntha"],
];
export const categoryLabel = (v) => (ASSET_CATEGORIES.find(([k]) => k === v) || [v, v])[1];
export const unitLabel = (v) => (SIZE_UNITS.find(([k]) => k === v) || [v, v])[1];

// Only these have a worth that changes over time and is tracked by hand.
// Everything else (vehicle, furniture, electronics, other) is counted at its purchase price.
export const VALUE_TRACKED = ["Land", "Property", "Jewellery"];
export const isTracked = (category) => VALUE_TRACKED.includes(category);
// Size is only meaningful for land and houses
export const HAS_SIZE = ["Land", "Property"];
// Which optional details each kind of asset asks for
export const HAS_INSURANCE = ["Vehicle"];
export const HAS_WARRANTY = ["Vehicle", "Electronics"];
export const NAME_AND_PRICE_ONLY = ["Furniture"]; // just what it is and what was paid
