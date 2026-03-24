// mockScraper.js — replaces tinyfish.js during local testing
// Generates realistic fake settlements and pushes them every few seconds
// Swap this out with tinyfish.js when going to production

const FAKE_SETTLEMENTS = [
  {
    name: "Samsung Galaxy Battery Defect Settlement",
    products: ["Samsung Galaxy S20", "Samsung Galaxy S21", "Samsung Galaxy S20 FE"],
    brands: ["Samsung"],
    purchaseDateStart: "2020-01-01",
    purchaseDateEnd: "2022-12-31",
    estimatedPayout: "up to $120",
    filingDeadline: "2026-06-30",
    proofRequired: true,
    claimFormUrl: "https://www.samsunggalaxysettlement.com/file-claim",
    sourceUrl: "https://www.topclassactions.com/samsung-galaxy-battery-settlement",
  },
  {
    name: "Kellogg's Protein Bar False Advertising Settlement",
    products: ["Special K Protein Bar", "Kellogg's Protein Bar", "Special K Cereal Bar"],
    brands: ["Kellogg's", "Special K"],
    purchaseDateStart: "2019-01-01",
    purchaseDateEnd: "2023-06-30",
    estimatedPayout: "up to $25",
    filingDeadline: "2026-05-15",
    proofRequired: false,
    claimFormUrl: "https://www.kelloggssettlement.com/claim",
    sourceUrl: "https://www.topclassactions.com/kelloggs-protein-bar-settlement",
  },
  {
    name: "Bose Headphones Privacy Data Settlement",
    products: ["Bose QuietComfort 35", "Bose SoundLink", "Bose QC45", "Bose 700"],
    brands: ["Bose"],
    purchaseDateStart: "2017-01-01",
    purchaseDateEnd: "2021-12-31",
    estimatedPayout: "up to $50",
    filingDeadline: "2026-07-01",
    proofRequired: false,
    claimFormUrl: "https://www.boseprivacysettlement.com/file",
    sourceUrl: "https://www.topclassactions.com/bose-privacy-settlement",
  },
  {
    name: "Apple iPhone Battery Throttling Settlement",
    products: ["iPhone 6", "iPhone 6S", "iPhone 7", "iPhone SE", "iPhone 8"],
    brands: ["Apple"],
    purchaseDateStart: "2018-01-01",
    purchaseDateEnd: "2023-12-31",
    estimatedPayout: "up to $92",
    filingDeadline: "2026-08-20",
    proofRequired: false,
    claimFormUrl: "https://www.applephonebatterysettlement.com/claim",
    sourceUrl: "https://www.topclassactions.com/apple-iphone-battery-settlement",
  },
  {
    name: "Red Bull Energy Drink False Advertising Settlement",
    products: ["Red Bull Energy Drink", "Red Bull Sugar Free", "Red Bull Zero"],
    brands: ["Red Bull"],
    purchaseDateStart: "2012-01-01",
    purchaseDateEnd: "2024-01-01",
    estimatedPayout: "up to $15",
    filingDeadline: "2026-04-30",
    proofRequired: false,
    claimFormUrl: "https://www.redbullsettlement.com/submit",
    sourceUrl: "https://www.topclassactions.com/red-bull-settlement",
  },
  {
    name: "Zoom Video Privacy Settlement",
    products: ["Zoom App", "Zoom Video Conferencing"],
    brands: ["Zoom"],
    purchaseDateStart: "2016-03-01",
    purchaseDateEnd: "2021-03-31",
    estimatedPayout: "up to $25",
    filingDeadline: "2026-09-15",
    proofRequired: false,
    claimFormUrl: "https://www.zoomsettlements.com/claim-form",
    sourceUrl: "https://www.topclassactions.com/zoom-privacy-settlement",
  },
  {
    name: "Snapple Beverage Mislabeling Settlement",
    products: ["Snapple Iced Tea", "Snapple Juice Drink", "Snapple Lemonade"],
    brands: ["Snapple"],
    purchaseDateStart: "2015-01-01",
    purchaseDateEnd: "2023-01-01",
    estimatedPayout: "up to $10",
    filingDeadline: "2026-06-01",
    proofRequired: false,
    claimFormUrl: "https://www.snapplesettlement.com/file",
    sourceUrl: "https://www.topclassactions.com/snapple-mislabeling-settlement",
  },
  {
    name: "Nissan Rogue Transmission Defect Settlement",
    products: ["Nissan Rogue 2017", "Nissan Rogue 2018", "Nissan Rogue 2019"],
    brands: ["Nissan"],
    purchaseDateStart: "2017-01-01",
    purchaseDateEnd: "2019-12-31",
    estimatedPayout: "up to $500",
    filingDeadline: "2026-10-01",
    proofRequired: true,
    claimFormUrl: "https://www.nissanroguesettlement.com/claim",
    sourceUrl: "https://www.topclassactions.com/nissan-rogue-transmission-settlement",
  },
];

// Returns a random subset of settlements to simulate "scraping 2 pages"
// Also slightly randomizes some values to simulate real variation across runs
function generateFakeSettlements(count = 5) {
  const shuffled = [...FAKE_SETTLEMENTS].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, count);

  return selected.map((s) => ({
    ...s,
    scrapedAt: new Date().toISOString(),
  }));
}

// Async generator — yields one settlement every N seconds continuously
// Use this to simulate a live scraper feed for testing
async function* fakeSettlementStream(intervalMs = 5000) {
  while (true) {
    const batch = generateFakeSettlements(3); // 3 per "scrape run"
    for (const settlement of batch) {
      yield settlement;
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    console.log("[MockScraper] Batch complete. Waiting 15s before next batch...");
    await new Promise((r) => setTimeout(r, 15000));
  }
}

// One-shot version — returns a batch immediately, no streaming
// This matches the same interface as tinyfish.js scrapeSettlements()
// So you can swap it in scrapeJob.js with zero changes
async function scrapeSettlements() {
  console.log("[MockScraper] Generating fake settlement data...");
  await new Promise((r) => setTimeout(r, 1000)); // Simulate network delay
  const results = generateFakeSettlements(5);
  console.log(`[MockScraper] Generated ${results.length} fake settlements`);
  return results;
}

module.exports = { scrapeSettlements, fakeSettlementStream };
