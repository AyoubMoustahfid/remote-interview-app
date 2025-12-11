import Problem from "../models/Problem.js";
import { generateProblemWithGemini } from "../services/generateProblem.js";

export async function createProblem(req, res) {
  try {
    const { topic } = req.body;

    if (!topic) {
      return res.status(400).json({ message: "Topic is required." });
    }

    const generated = await generateProblemWithGemini(topic);
    // console.log('generated', generated)

    const problem = new Problem({
      ...generated,
      userId: req.user._id,
      clerkId: req.user.clerkId,
      solved: false,
    });

    await problem.save();

    res.status(201).json({
      message: "Problem generated successfully",
      problem,
    });

  } catch (err) {
    console.error("Problem generation error:", err);
    res.status(500).json({ message: "Failed to generate problem", error: err.message });
  }
}


export async function getProblemsByUser(req, res) {
  try {
    const {clerkId} = req.params
    const problems = await Problem.find({ clerkId }).sort({ createdAt: -1 });

    res.status(200).json({
      count: problems.length,
      problems,
    });

  } catch (err) {
    console.error("Fetch user problems error:", err);
    res.status(500).json({ message: "Failed to fetch problems", error: err.message });
  }
}

export async function getProblemByTitle(req, res) {
    try {
        const { title } = req.params;
        
        if (!title) {
            return res.status(400).json({
                success: false,
                message: "Title parameter is required"
            });
        }

        // Decode URL-encoded title
        const decodedTitle = decodeURIComponent(title);
        
        // Find problem by title (case-insensitive search)
        const problem = await Problem.findOne({ 
            title: { $regex: new RegExp(`^${decodedTitle}$`, 'i') } 
        });

        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found!"
            });
        }

        res.status(200).json({
            success: true,
            problem
        });
    } catch (err) {
        console.error("Error in getProblemByTitle:", err);
        return res.status(500).json({ 
            success: false,
            message: "Failed to fetch problem by title",
            error: err.message 
        });
    }
}
