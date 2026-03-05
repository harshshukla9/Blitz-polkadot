import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, unique: true, lowercase: true },
    balance: { type: Number, required: true, default: 0, min: 0 },
    // Portion of balance that comes from non-withdrawable rewards (daily spins, promos, etc.).
    // This amount is playable but not withdrawable; only profit made using it can be withdrawn.
    freeSpinBalance: { type: Number, required: true, default: 0, min: 0 },
    icon: { type: String, default: null },
    deposits: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Map of txHash → { segment, prize, ts } for daily spin records (prevents double-claim)
    spins: { type: mongoose.Schema.Types.Mixed, default: {} },
    totalDeposited: { type: Number, default: 0, min: 0 },
    totalWithdrawn: { type: Number, default: 0, min: 0 },
    withdrawals: {
      type: [{
        amount: { type: Number, required: true },
        nonce: { type: Number, required: true },
        txHash: { type: String, default: null },
        status: { type: String, enum: ['pending', 'confirmed', 'failed'], default: 'pending' },
        createdAt: { type: Date, default: Date.now },
      }],
      default: [],
    },
    // Farcaster (from useFrame context)
    fid: { type: Number, default: null },
    pfpUrl: { type: String, default: null },
    displayName: { type: String, default: null },
    username: { type: String, default: null },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
