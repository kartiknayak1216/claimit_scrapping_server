const kafka = require("./kafka");
const { connectMongo } = require("./mongo");

const TOPICS = {
  RAW_SETTLEMENTS: "raw-settlements",
  NEW_SETTLEMENT_FOUND: "new-settlement-found",
};

// ─── KAFKA ────────────────────────────────────────────────────────────────────
async function createTopics() {
  const admin = kafka.admin();
  await admin.connect();

  const existing = await admin.listTopics();
  const toCreate = [];

  if (!existing.includes(TOPICS.RAW_SETTLEMENTS)) {
    toCreate.push({ topic: TOPICS.RAW_SETTLEMENTS, numPartitions: 3 });
  }
  if (!existing.includes(TOPICS.NEW_SETTLEMENT_FOUND)) {
    toCreate.push({ topic: TOPICS.NEW_SETTLEMENT_FOUND, numPartitions: 3 });
  }

  if (toCreate.length > 0) {
    await admin.createTopics({ topics: toCreate });
    toCreate.forEach((t) =>
      console.log(`✅ Topic '${t.topic}' created with 3 partitions`)
    );
  } else {
    console.log("[Admin] Kafka: all topics already exist");
  }

  await admin.disconnect();
}

// ─── MONGODB ──────────────────────────────────────────────────────────────────
// Indexes are created once at startup — MongoDB skips silently if they already exist
async function createIndexes() {
  const db = await connectMongo();
  const settlements = db.collection("settlements");

  // Unique on sourceUrl — this is what enforces no duplicate settlements
  await settlements.createIndex({ sourceUrl: 1 }, { unique: true });

  // Text index — used by Match Engine to search products/brands by keyword
  await settlements.createIndex({ products: "text", brands: "text", name: "text" });

  // Query indexes — for filtering by deadline and sorting by scrape date
  await settlements.createIndex({ filingDeadline: 1 });
  await settlements.createIndex({ scrapedAt: -1 });

  console.log("[Admin] MongoDB: settlements indexes ready");
}

// ─── BOOTSTRAP ────────────────────────────────────────────────────────────────
// Single function called once in index.js before anything else starts
async function bootstrap() {
  console.log("[Admin] Bootstrapping infrastructure...");
  await createTopics();
  await createIndexes();
  console.log("[Admin] Bootstrap complete ✅");
}

module.exports = { bootstrap, TOPICS };
