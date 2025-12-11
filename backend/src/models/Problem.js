import mongoose from "mongoose";

const problemSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  clerkId: {
    type: String,
    required: true,
    index: true,
  },
  solved: {
    type: Boolean,
    default: false,
  },
  problemId: { 
    type: String, 
    required: true,
    trim: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  difficulty: {
    type: String,
    enum: ['Easy', 'Medium', 'Hard'],
    required: true
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    text: {
      type: String,
      required: true
    },
    notes: [String],
  },
  examples: [
    {
      input: String,
      output: String,
      explanation: String,
    },
  ],
  constraints: [String],
  starterCode: {
    javascript: String,
    python: String,
    java: String,
  },
  expectedOutput: {
    javascript: String,
    python: String,
    java: String,
  },
}, { 
  timestamps: true,
  // Disable the virtual id getter to avoid conflicts
  id: false 
});

// ✅ Add compound index for uniqueness per user per problem
problemSchema.index({ userId: 1, problemId: 1 }, { unique: true });

export default mongoose.model("Problem", problemSchema);