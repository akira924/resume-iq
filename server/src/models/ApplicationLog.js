import mongoose from 'mongoose';

// One entry per resume generated in the extension: who applied to which company, and when
// (createdAt, set by the server).
const applicationLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: String, required: true, trim: true, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Analytics reads one user's entries over a date range.
applicationLogSchema.index({ user: 1, createdAt: 1 });

export const ApplicationLog = mongoose.model('ApplicationLog', applicationLogSchema);
