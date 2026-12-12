// Catalog of subscription platforms for the Subscriptions form.
//
// IMPORTANT: prices are INDICATIVE (INR, incl. GST, from memory) and platforms change
// them often. They only pre-fill the amount - the user can always edit it. Platforms
// with `plans: []` have no suggested prices (enter the amount manually).
// To update: edit this file only. cycle is "monthly" or "yearly".

const m = (name, price) => ({ name, price, cycle: "monthly" });
const y = (name, price) => ({ name, price, cycle: "yearly" });

export const CATALOG = [
  // ---- Video streaming ----
  { name: "Netflix", category: "Video streaming", plans: [m("Mobile", 149), m("Basic", 199), m("Standard", 499), m("Premium", 649)] },
  { name: "JioHotstar (Disney+ Hotstar)", category: "Video streaming", plans: [m("Super", 299), y("Super", 899), m("Premium", 499), y("Premium", 1499)] },
  { name: "Amazon Prime (Video + shopping)", category: "Video streaming", plans: [m("Prime", 299), y("Prime", 1499), y("Prime Lite", 799)] },
  { name: "Crunchyroll", category: "Video streaming", plans: [m("Fan", 79), m("Mega Fan", 99)] },
  { name: "SonyLIV", category: "Video streaming", plans: [y("Mobile", 399), y("Premium", 1499)] },
  { name: "ZEE5", category: "Video streaming", plans: [y("Premium", 699)] },
  { name: "Apple TV+", category: "Video streaming", plans: [m("Individual", 99)] },
  { name: "YouTube Premium", category: "Video streaming", plans: [m("Student", 89), m("Individual", 149), m("Family", 299), y("Individual", 1490)] },
  { name: "Lionsgate Play", category: "Video streaming", plans: [] },
  { name: "Sun NXT", category: "Video streaming", plans: [] },
  { name: "Aha", category: "Video streaming", plans: [] },
  { name: "ManoramaMAX", category: "Video streaming", plans: [] },
  { name: "hoichoi", category: "Video streaming", plans: [] },
  { name: "ALTBalaji", category: "Video streaming", plans: [] },
  { name: "Discovery+", category: "Video streaming", plans: [] },
  { name: "Eros Now", category: "Video streaming", plans: [] },
  { name: "ShemarooMe", category: "Video streaming", plans: [] },
  { name: "Chaupal", category: "Video streaming", plans: [] },
  { name: "MUBI", category: "Video streaming", plans: [] },
  { name: "Hungama Play", category: "Video streaming", plans: [] },
  { name: "Tata Play Binge", category: "Video streaming", plans: [] },
  { name: "Airtel Xstream Play", category: "Video streaming", plans: [] },
  { name: "Planet Marathi", category: "Video streaming", plans: [] },
  { name: "Kooku", category: "Video streaming", plans: [] },

  // ---- Music & audio ----
  { name: "Spotify", category: "Music & audio", plans: [m("Student", 59), m("Individual", 119), m("Duo", 149), m("Family", 179)] },
  { name: "YouTube Music Premium", category: "Music & audio", plans: [m("Individual", 99), m("Family", 149)] },
  { name: "Apple Music", category: "Music & audio", plans: [m("Student", 59), m("Individual", 99), m("Family", 149)] },
  { name: "JioSaavn Pro", category: "Music & audio", plans: [m("Pro", 99)] },
  { name: "Gaana Plus", category: "Music & audio", plans: [] },
  { name: "Amazon Music", category: "Music & audio", plans: [] },
  { name: "Audible", category: "Music & audio", plans: [m("Audible", 199)] },
  { name: "Pocket FM", category: "Music & audio", plans: [] },
  { name: "Kuku FM", category: "Music & audio", plans: [] },
  { name: "Storytel", category: "Music & audio", plans: [] },

  // ---- Gaming ----
  { name: "Xbox Game Pass", category: "Gaming", plans: [] },
  { name: "PlayStation Plus", category: "Gaming", plans: [] },
  { name: "Nintendo Switch Online", category: "Gaming", plans: [] },
  { name: "EA Play", category: "Gaming", plans: [] },
  { name: "Apple Arcade", category: "Gaming", plans: [m("Apple Arcade", 99)] },
  { name: "Google Play Pass", category: "Gaming", plans: [] },
  { name: "Steam / Discord Nitro", category: "Gaming", plans: [] },

  // ---- Cloud storage & productivity ----
  { name: "Google One", category: "Cloud & productivity", plans: [m("100 GB", 130), m("200 GB", 210), m("2 TB", 650)] },
  { name: "iCloud+", category: "Cloud & productivity", plans: [m("50 GB", 75), m("200 GB", 219), m("2 TB", 749)] },
  { name: "Microsoft 365", category: "Cloud & productivity", plans: [] },
  { name: "Dropbox", category: "Cloud & productivity", plans: [] },
  { name: "Adobe Creative Cloud", category: "Cloud & productivity", plans: [] },
  { name: "Canva Pro", category: "Cloud & productivity", plans: [] },
  { name: "Notion", category: "Cloud & productivity", plans: [] },
  { name: "Evernote", category: "Cloud & productivity", plans: [] },
  { name: "Zoom", category: "Cloud & productivity", plans: [] },
  { name: "Grammarly", category: "Cloud & productivity", plans: [] },
  { name: "LinkedIn Premium", category: "Cloud & productivity", plans: [] },
  { name: "1Password / Bitwarden", category: "Cloud & productivity", plans: [] },
  { name: "GitHub", category: "Cloud & productivity", plans: [] },

  // ---- AI tools ----
  { name: "ChatGPT Plus", category: "AI tools", plans: [m("Plus", 1999)] },
  { name: "Claude Pro", category: "AI tools", plans: [] },
  { name: "Google AI Pro (Gemini)", category: "AI tools", plans: [] },
  { name: "Perplexity Pro", category: "AI tools", plans: [] },
  { name: "Midjourney", category: "AI tools", plans: [] },

  // ---- Learning ----
  { name: "Duolingo Super", category: "Learning", plans: [] },
  { name: "Coursera Plus", category: "Learning", plans: [] },
  { name: "Udemy", category: "Learning", plans: [] },
  { name: "Skillshare", category: "Learning", plans: [] },
  { name: "Unacademy", category: "Learning", plans: [] },
  { name: "BYJU'S", category: "Learning", plans: [] },
  { name: "Physics Wallah", category: "Learning", plans: [] },
  { name: "Brilliant", category: "Learning", plans: [] },
  { name: "Masterclass", category: "Learning", plans: [] },

  // ---- News & reading ----
  { name: "Kindle Unlimited", category: "News & reading", plans: [m("Kindle Unlimited", 169)] },
  { name: "The Hindu", category: "News & reading", plans: [] },
  { name: "Hindustan Times", category: "News & reading", plans: [] },
  { name: "Economic Times Prime", category: "News & reading", plans: [] },
  { name: "Times Prime", category: "News & reading", plans: [] },
  { name: "The New York Times", category: "News & reading", plans: [] },
  { name: "Medium", category: "News & reading", plans: [] },
  { name: "Magzter", category: "News & reading", plans: [] },

  // ---- Food, shopping & memberships ----
  { name: "Swiggy One", category: "Food & memberships", plans: [] },
  { name: "Zomato Gold", category: "Food & memberships", plans: [] },
  { name: "Flipkart VIP / SuperCoin", category: "Food & memberships", plans: [] },
  { name: "Myntra Insider", category: "Food & memberships", plans: [] },
  { name: "Uber One", category: "Food & memberships", plans: [] },
  { name: "Cult.fit", category: "Health & fitness", plans: [] },
  { name: "HealthifyMe", category: "Health & fitness", plans: [] },
  { name: "Fitbit Premium", category: "Health & fitness", plans: [] },
  { name: "Headspace / Calm", category: "Health & fitness", plans: [] },

  // ---- Security, telecom & other ----
  { name: "NordVPN", category: "Security & utilities", plans: [] },
  { name: "ExpressVPN", category: "Security & utilities", plans: [] },
  { name: "Norton", category: "Security & utilities", plans: [] },
  { name: "McAfee", category: "Security & utilities", plans: [] },
  { name: "Quick Heal", category: "Security & utilities", plans: [] },
  { name: "Jio / Airtel / Vi recharge", category: "Security & utilities", plans: [] },
  { name: "Tinder / Bumble", category: "Other", plans: [] },
];

export const findPlatform = (name) =>
  CATALOG.find((p) => p.name.toLowerCase() === (name || "").trim().toLowerCase());
