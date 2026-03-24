const { scrapeSettlements } = require("../scraper/tinyfish"); // 👈 swap to tinyfish.js for production
const { publishRawSettlement, disconnectProducer } = require("../scraper/producer");

async function runScrapeJob() {
  console.log("[Job] ========== Scrape job started ==========");
  console.log("[Job] Time:", new Date().toISOString());

  try {
    // Step 1: Scrape all settlements from TopClassActions (2 pages)
    const settlements = await scrapeSettlements();

    if (settlements.length === 0) {
      console.warn("[Job] No settlements scraped — nothing to publish");
      return;
    }

    // Step 2: Push each one to Kafka topic: raw-settlements
    // The consumer will validate, deduplicate, and save to MongoDB
    let published = 0;
    for (const settlement of settlements) {
      try {
        await publishRawSettlement(settlement);
        published++;
      } catch (err) {
        console.error(`[Job] Failed to publish "${settlement.name}":`, err.message);
      }
    }

    console.log(`[Job] Published ${published}/${settlements.length} settlements to Kafka`);
  } catch (err) {
    console.error("[Job] Scrape job failed:", err.message);
  } finally {
    await disconnectProducer();
    console.log("[Job] ========== Scrape job finished ==========");
  }
}

module.exports = { runScrapeJob };
