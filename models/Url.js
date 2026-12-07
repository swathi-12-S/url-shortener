const mongoose = require("mongoose");

const visitSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Date,
      default: Date.now,
    },
    referrer: {
      type: String,
      default: "Direct",
      maxlength: 300,
    },
    userAgent: {
      type: String,
      default: "Unknown",
      maxlength: 300,
    },
  },
  { _id: false }
);

const urlSchema = new mongoose.Schema(
  {
    originalUrl: {
      type: String,
      required: true,
      trim: true,
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    totalClicks: {
      type: Number,
      default: 0,
      min: 0,
    },
    visitHistory: {
      type: [visitSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Url", urlSchema);
