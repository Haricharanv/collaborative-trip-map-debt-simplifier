import mongoose from 'mongoose';

const AVATAR_PALETTE = [
  '#38BDF8',
  '#34D399',
  '#FB7185',
  '#FBBF24',
  '#A78BFA',
  '#2DD4BF',
  '#F97316',
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatarColor: {
      type: String,
      default: () => AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)],
    },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
export { AVATAR_PALETTE };
