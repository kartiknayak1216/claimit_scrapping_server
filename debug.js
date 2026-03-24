require("dotenv").config();

const BASE_URL = "https://topclassactions.com/category/lawsuit-settlements/open-lawsuit-settlements/";
const TINYFISH_URL = "https://agent.tinyfish.ai/v1/automation/run-sse";

const PAGE_TO_START = 3;
const PAGES_TO_SCRAPE = 1;

async function runAgent(url, goal) {
  const response = await fetch(TINYFISH_URL, {
    method: "POST",
    headers: {
      "X-API-Key": process.env.TINYFISH_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url, goal, browser_profile: "stealth" }),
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

    const chunk = decoder.decode(value, { stream: true });
    buffer += chunk;

    // DEBUG — log every raw chunk coming in
    console.log(`[RAW CHUNK] >>>\n${chunk}\n<<<`);

    const lines = buffer.split("\n");
    buffer = lines.pop();

    for (const line of lines) {
      // DEBUG — log every line
      console.log(`[RAW LINE] ${JSON.stringify(line)}`);

      if (!line.startsWith("data: ")) continue;

      const raw = line.slice(6).trim();
      console.log(`[RAW DATA] ${raw}`);

      let event;
      try {
        event = JSON.parse(raw);
      } catch (e) {
        console.warn(`[PARSE FAIL] ${e.message} — raw: ${raw}`);
        continue;
      }

      console.log(`[EVENT TYPE] ${event.type}`);

      if (event.type === "STARTED") {
        console.log(`  [TinyFish] Run started: ${event.runId}`);
      }
      if (event.type === "PROGRESS") {
        console.log(`  [TinyFish] ${event.purpose}`);
      }
      if (event.type === "COMPLETE") {
        console.log(`[COMPLETE STATUS] ${event.status}`);
        console.log(`[COMPLETE FULL EVENT] ${JSON.stringify(event, null, 2)}`);
        if (event.status === "COMPLETED") {
          resultJson = event.resultJson;
          console.log(`[resultJson received] ${JSON.stringify(resultJson, null, 2)}`);
        } else {
          throw new Error(`TinyFish run failed: ${event.error?.message || event.status}`);
        }
      }
    }
  }

  if (!resultJson) throw new Error("TinyFish completed but no resultJson received");
  return resultJson;
}

function listingGoal(pageNumber) {
  return `
    Go to ${BASE_URL}

    1. Find the dropdown with id "search-filter-text" and select "date" (Date Added). Wait 5 seconds.
    ${pageNumber > 1 ? `2. Find the pagination and click number ${pageNumber}. Wait 5 seconds.` : ""}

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

async function scrapeSettlements() {
  for (let page = PAGE_TO_START; page < PAGE_TO_START + PAGES_TO_SCRAPE; page++) {
    console.log(`[Scraper] Listing page ${page}...`);
    try {
      const result = await runAgent(BASE_URL, listingGoal(page));
      console.log(`[FINAL RESULT]`, JSON.stringify(result, null, 2));
    } catch (err) {
      console.error(`[Scraper] Failed:`, err.message);
    }
  }
}

scrapeSettlements();