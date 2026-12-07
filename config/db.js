const mongoose = require("mongoose");

async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error("MONGODB_URI is not configured.");
  }
  await mongoose.connect(mongoUri);
  return mongoose.connection;
}

module.exports = { connectDatabase };
