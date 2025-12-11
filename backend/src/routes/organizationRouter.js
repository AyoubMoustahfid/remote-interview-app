// routes/organizationRoutes.js
import express from "express";
import {
    addProblemToOrganization,
    createOrganization,
    createOrganizationSession,
    getAdminOrganizations,
    getOrganizationActiveSessions,
    getOrganizationMembers,
    getOrganizationProblems,
    getPendingInvitations,
    getUserOrganizations,
    inviteMemberToOrganization,
    joinOrganizationSession,
    removeMemberFromOrganization,
    respondToInvitation
} from "../controllers/organizationController.js";
import { protectRoute } from "../middleware/protectRoute.js";

const router = express.Router();

// Admin routes
router.post("/", protectRoute, createOrganization);
router.get("/admin", protectRoute, getAdminOrganizations);
router.post("/add-problem", protectRoute, addProblemToOrganization);
router.get("/:organizationId/members", protectRoute, getOrganizationMembers);
router.delete( "/:organizationId/members/:memberId", protectRoute, removeMemberFromOrganization);
router.post("/invite", protectRoute, inviteMemberToOrganization);

// Admin: Create session for organization problem
router.post("/create-session", protectRoute, createOrganizationSession);

// Organization sessions routes
router.get("/:organizationId/sessions/active", protectRoute, getOrganizationActiveSessions);
router.post("/sessions/:sessionId/join", protectRoute, joinOrganizationSession);

// User routes
router.get("/invitations/pending", protectRoute, getPendingInvitations);
router.post("/invitations/:invitationId/respond", protectRoute, respondToInvitation);
router.get("/user/organizations", protectRoute, getUserOrganizations);
router.get("/:organizationId/problems", protectRoute, getOrganizationProblems);

export default router;