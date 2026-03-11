import mongoose from 'mongoose';

export type PredictionDirection = 'long' | 'short';
export type PredictionTimeframe = 5 | 10 | 30 | 60; // seconds

const predictionSchema = new mongoose.Schema(
  {
    predictionId: { type: String, required: true, unique: true },
    userAddress: { type: String, required: true, lowercase: true },
    asset: { type: String, required: true },
    timeframe: { type: Number, required: true, enum: [5, 10, 30, 60] },
    direction: { type: String, required: true, enum: ['long', 'short'] },
    entryPrice: { type: Number, required: true },
    exitPrice: { type: Number, default: null },
    amount: { type: Number, required: true },
    won: { type: Boolean, default: null },
    payout: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    settledAt: { type: Date, default: null },
    settled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

predictionSchema.index({ userAddress: 1, settled: 1 });
predictionSchema.index({ userAddress: 1, expiresAt: 1 });
predictionSchema.index({ userAddress: 1, createdAt: -1 });

export const Prediction =
  mongoose.models.Prediction ||
  mongoose.model('Prediction', predictionSchema);

