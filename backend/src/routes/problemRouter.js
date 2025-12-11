import express from "express";
import { createProblem, getProblemByTitle, getProblemsByUser } from "../controllers/problemController.js";
import { protectRoute } from "../middleware/protectRoute.js";


const router = express.Router()

router.post('/generate', protectRoute, createProblem)
router.get('/user/:clerkId', protectRoute, getProblemsByUser)
router.get('/:title', protectRoute, getProblemByTitle)

export default router;
