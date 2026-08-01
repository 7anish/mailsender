const mongoose = require('mongoose');
const config = require('../config');

const hrSchema = new mongoose.Schema(
  {
    Name: String,
    Email: String,
    Title: String,
    Company: String,
    isFollowUp: Boolean,
    isMailSent: Boolean,
    type: String,

    // Written by this app.
    sentAt: Date,
    sentFrom: String, // gmail address that sent it
    templateId: String, // which of the 26 templates was used
    attempts: { type: Number, default: 0 },
    lastError: String,
    lastAttemptAt: Date,
    permanentlyFailed: { type: Boolean, default: false },
  },
  { strict: false }
);

// Makes the "next unsent HR" query an index scan instead of a collection scan.
hrSchema.index({ type: 1, isMailSent: 1, permanentlyFailed: 1, _id: 1 });
hrSchema.index({ Email: 1 });

module.exports = mongoose.model('HrRecord', hrSchema, config.collectionName);
