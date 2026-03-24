const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
dns.setDefaultResultOrder("ipv4first");

require("dotenv").config();
const { bootstrap } = require("./config/admin");
const { startConsumer } = require("./consumer/processor");
const { runScrapeJob } = require("./jobs/scrapeJob");

async function main() {
  console.log("[Main] ClaimIt Scraper Service starting...");
  await bootstrap();
  await startConsumer();
  console.log("[Main] Consumer is live");
  console.log("[Main] Running scrape job...");
  await runScrapeJob();
  // TODO: add cron schedule here later
}

main().catch((err) => {
  console.error("[Main] Fatal error:", err);
  process.exit(1);
});