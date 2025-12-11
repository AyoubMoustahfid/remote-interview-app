import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    profileImage: {
      type: String,
      default: "",
    },
    clerkId: {
      type: String,
      required: true,
      unique: true,
    },
    // Store multiple organizations
    organizations: [
      {
        organizationId: String,
        organizationName: String,
        organizationImageUrl: String,
        role: String,
        isPrimary: { type: Boolean, default: false }
      }
    ],
    // Keep a reference to primary organization for quick access
    primaryOrganizationId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;