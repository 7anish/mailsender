const mongoose = require('mongoose');

/**
 * One document per successful/failed send attempt. Used for two things:
 *  1. Enforcing the per-account daily quota across process restarts.
 *  2. An audit trail of who got mailed, from which account, with which template.
 */
const sendLogSchema = new mongoose.Schema({
  day: { type: String, required: true, index: true }, // 'YYYY-MM-DD' in config.timezone
  accountId: { type: String, required: true },
  accountEmail: String,
  hrId: mongoose.Schema.Types.ObjectId,
  toEmail: String,
  company: String,
  templateId: String,
  subject: String,
  status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
  error: String,
  messageId: String,
  createdAt: { type: Date, default: Date.now },
});

sendLogSchema.index({ day: 1, accountId: 1, status: 1 });
sendLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('SendLog', sendLogSchema, 'sendlogs');
