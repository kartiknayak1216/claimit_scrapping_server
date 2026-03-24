const kafka = require("../config/kafka");

const producer = kafka.producer();
let connected = false;

async function connectProducer() {
  if (connected) return;
  await producer.connect();
  connected = true;
  console.log("[Producer] Kafka producer connected");
}

// Push one raw settlement into Kafka topic: raw-settlements
async function publishRawSettlement(settlement) {
  await connectProducer();
  await producer.send({
    topic: "raw-settlements",
    messages: [
      {
        key: settlement.claimFormUrl || settlement.sourceUrl, // unique key per settlement
        value: JSON.stringify({
          ...settlement,
          scrapedAt: new Date().toISOString(),
        }),
      },
    ],
  });
}

async function disconnectProducer() {
  await producer.disconnect();
  connected = false;
}

module.exports = { publishRawSettlement, disconnectProducer };
