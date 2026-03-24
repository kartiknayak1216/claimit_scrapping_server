require("dotenv").config();

// Fix Windows DNS SRV resolution — must happen before MongoClient loads
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]); // Force Google DNS
dns.setDefaultResultOrder("ipv4first");

const { MongoClient } = require("mongodb");

let db = null;

async function connectMongo() {
  if (db) return db;
  const client = new MongoClient(process.env.MONGO_URL, {
    tls: true,
    family: 4,
    serverSelectionTimeoutMS: 30000,
  });
  await client.connect();
  db = client.db("claimit");
  console.log("[MongoDB] Connected to claimit database");
  return db;
}

module.exports = { connectMongo };