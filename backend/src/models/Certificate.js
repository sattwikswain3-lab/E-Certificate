import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    normalizedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    certificateId: {
      type: String,
      required: true,
    },
    accessTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    storageReference: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['processing', 'generated', 'failed'],
      default: 'processing',
      required: true,
    },
    emailStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
      required: true,
    },
    emailError: {
      type: String,
      default: null,
    },
    emailSentAt: {
      type: Date,
      default: null,
    },
    retrievalCodeHash: {
      type: String,
      default: null,
      select: false,
    },
    retrievalCodeExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    retrievalAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'certificates',
    timestamps: true,
  }
);

certificateSchema.index({ normalizedEmail: 1 }, { unique: true });
certificateSchema.index({ certificateId: 1 }, { unique: true });

export const Certificate = mongoose.model('Certificate', certificateSchema);


