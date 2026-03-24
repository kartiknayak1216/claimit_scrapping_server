require("dotenv").config();

const BASE_URL = "https://topclassactions.com/category/lawsuit-settlements/open-lawsuit-settlements/";
const TINYFISH_URL = "https://agent.tinyfish.ai/v1/automation/run-sse";

const PAGE_TO_START = 1;
const PAGES_TO_SCRAPE = 2;

// ─── Core TinyFish SSE caller ─────────────────────────────────────────────────
async function runAgent(url, goal) {
  const response = await fetch(TINYFISH_URL, {
    method: "POST",
    headers: {
      "X-API-Key": process.env.TINYFISH_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url,
      goal,
      browser_profile: "stealth",
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`TinyFish HTTP ${response.status}: ${err}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let resultJson = null;
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");

    // Keep last incomplete line in buffer
    buffer = lines.pop();

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;

      let event;
      try {
        event = JSON.parse(line.slice(6));
      } catch {
        continue;
      }

      if (event.type === "STARTED") {
        console.log(`  [TinyFish] Run started: ${event.run_id}`);
      }
      if (event.type === "STREAMING_URL") {
        console.log(`  [TinyFish] Live: ${event.streaming_url}`);
      }
      if (event.type === "PROGRESS") {
        console.log(`  [TinyFish] ${event.purpose}`);
      }
      if (event.type === "COMPLETE") {
        if (event.status === "COMPLETED") {
          // TinyFish wraps data as event.result.result — not event.resultJson
          resultJson = event.result?.result ?? event.result ?? event.resultJson;
        } else {
          throw new Error(`TinyFish run failed: ${event.error?.message || event.status}`);
        }
      }
      // HEARTBEAT — ignore, just keeps connection alive
    }
  }

  if (!resultJson) throw new Error("TinyFish completed but no resultJson received");
  return resultJson;
}

// ─── Listing page goal ────────────────────────────────────────────────────────
function listingGoal(pageNumber) {
  return `
    Go to ${BASE_URL}

    1. Find the dropdown with id "search-filter-text" and select "date" (Date Added). Wait 3 seconds.
    ${pageNumber > 1 ? `2. Find the pagination and click number ${pageNumber}. Wait 3 seconds.` : ""}

    3. Find every settlement listing on the page. Each listing is inside an li element with class "single-post-wrap".

    For each listing extract:
    - title: the h4 heading text
    - url: the full link URL (href)
    - deadline: the deadline date shown
    - dateAdded: the date it was added

    Return a JSON array of all settlements found. Format:
    [{ "title": "...", "url": "https://...", "deadline": "...", "dateAdded": "..." }]

    Return ONLY the JSON array. Nothing else.
  `;
}

// ─── Detail page goal ─────────────────────────────────────────────────────────
function detailGoal(settlementUrl) {
  return `
    Extract from this class action settlement page:
    1. Settlement name (main heading)
    2. All specific product names mentioned
    3. All brand or company names mentioned
    4. Qualifying purchase start date
    5. Qualifying purchase end date
    6. Estimated payout per person
    7. Filing deadline date
    8. Whether proof of purchase is required (true or false)
    9. Claim form URL (look for "file a claim" or "submit claim" links)

    Return ONLY this JSON object:
    {
      "name": string,
      "products": string[],
      "brands": string[],
      "purchaseDateStart": string|null,
      "purchaseDateEnd": string|null,
      "estimatedPayout": string|null,
      "filingDeadline": string|null,
      "proofRequired": boolean,
      "claimFormUrl": string|null,
      "sourceUrl": "${settlementUrl}"
    }
  `;
}

// ─── Main export ──────────────────────────────────────────────────────────────
async function scrapeSettlements() {
  const allListings = [];

  // Step 1 — collect listings
  for (let page = PAGE_TO_START; page < PAGE_TO_START + PAGES_TO_SCRAPE; page++) {
    console.log(`[Scraper] Listing page ${page}...`);
    try {
      const result = await runAgent(BASE_URL, listingGoal(page));

      // resultJson may be array directly or wrapped in a key
      // DEBUG — log raw result to see exact shape TinyFish returns
      console.log(`[DEBUG] Raw resultJson:`, JSON.stringify(result, null, 2));

      const listings = Array.isArray(result)
        ? result
        : result?.listings || result?.data || result?.results || Object.values(result || {})[0] || [];

      console.log(`[Scraper] Page ${page}: ${listings.length} listings`);
      allListings.push(...listings);
    } catch (err) {
      console.error(`[Scraper] Page ${page} failed:`, err.message);
    }

    await new Promise((r) => setTimeout(r, 4000));
  }

  console.log(`[Scraper] Total listings: ${allListings.length}`);
  if (allListings.length === 0) return [];

  // Step 2 — detail pages
  const detailed = [];

  for (const listing of allListings) {
    if (!listing.url) continue;
    console.log(`[Scraper] Detail: ${listing.title}`);

    try {
      const detail = await runAgent(listing.url, detailGoal(listing.url));

      if (detail?.name) {
        if (!detail.filingDeadline && listing.deadline) {
          detail.filingDeadline = listing.deadline;
        }
        detailed.push(detail);
        console.log(`[Scraper] ✓ ${detail.name}`);
      } else {
        console.warn(`[Scraper] No detail for: ${listing.url}`);
      }
    } catch (err) {
      console.error(`[Scraper] Detail failed ${listing.url}:`, err.message);
    }

    await new Promise((r) => setTimeout(r, 5000));
  }

  console.log(`[Scraper] Done — ${detailed.length} settlements ready`);
  return detailed;
}

module.exports = { scrapeSettlements };