const kafka = require("../config/kafka");
const { connectMongo } = require("../config/mongo");

const consumer = kafka.consumer({ groupId: "claimit-settlement-processor" });
const newEventProducer = kafka.producer();

async function startConsumer() {
  const db = await connectMongo();
  const settlements = db.collection("settlements");

  await consumer.connect();
  await newEventProducer.connect();
  console.log("[Consumer] Kafka consumer connected and listening to raw-settlements");

  await consumer.subscribe({ topic: "raw-settlements", fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ message }) => {
      let data;
      try {
        data = JSON.parse(message.value.toString());
      } catch (err) {
        console.error("[Consumer] Failed to parse message:", err.message);
        return;
      }

      // --- VALIDATION ---
      // A settlement is useless if it has no products and no name
      if (!data.name) {
        console.warn("[Consumer] Skipped: missing name");
        return;
      }
      if (!data.products || data.products.length === 0) {
        console.warn(`[Consumer] Skipped: no products found for "${data.name}"`);
        return;
      }
      if (!data.sourceUrl) {
        console.warn(`[Consumer] Skipped: no source URL for "${data.name}"`);
        return;
      }

      // --- DEDUPLICATION ---
      // Check if this settlement already exists by sourceUrl (most reliable unique key)
      const existing = await settlements.findOne({ sourceUrl: data.sourceUrl });

      if (existing) {
        // Settlement exists — check if anything important changed
        const deadlineChanged = existing.filingDeadline !== data.filingDeadline;
        const payoutChanged = existing.estimatedPayout !== data.estimatedPayout;

        if (deadlineChanged || payoutChanged) {
          // Update the existing document with fresh data
          await settlements.updateOne(
            { sourceUrl: data.sourceUrl },
            {
              $set: {
                filingDeadline: data.filingDeadline,
                estimatedPayout: data.estimatedPayout,
                scrapedAt: data.scrapedAt,
              },
            }
          );
          console.log(`[Consumer] Updated existing: "${data.name}"`);
        } else {
          console.log(`[Consumer] No change, skipped: "${data.name}"`);
        }
        return; // Either way, not a NEW settlement — don't fire Kafka event
      }

      // --- SAVE NEW SETTLEMENT ---
      const doc = {
        name: data.name,
        products: data.products,           // array of strings
        brands: data.brands || [],         // array of strings
        purchaseDateStart: data.purchaseDateStart || null,
        purchaseDateEnd: data.purchaseDateEnd || null,
        estimatedPayout: data.estimatedPayout || null,
        filingDeadline: data.filingDeadline || null,
        proofRequired: data.proofRequired ?? false,
        claimFormUrl: data.claimFormUrl || null,
        sourceUrl: data.sourceUrl,
        scrapedAt: data.scrapedAt,
        createdAt: new Date().toISOString(),
      };

      const result = await settlements.insertOne(doc);
      console.log(`[Consumer] ✓ Saved new settlement: "${data.name}"`);

      // --- PUBLISH NEW SETTLEMENT EVENT ---
      // Match Engine listens to this and re-runs matching for all users
      await newEventProducer.send({
        topic: "new-settlement-found",
        messages: [
          {
            key: result.insertedId.toString(),
            value: JSON.stringify({
              settlementId: result.insertedId.toString(),
              settlementName: data.name,
              products: data.products,
              brands: data.brands || [],
              foundAt: new Date().toISOString(),
            }),
          },
        ],
      });

      console.log(`[Consumer] ✓ Published new-settlement-found for: "${data.name}"`);
    },
  });
}

module.exports = { startConsumer };
