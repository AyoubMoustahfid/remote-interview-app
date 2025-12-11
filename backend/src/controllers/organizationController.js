// controllers/organizationController.js
import mongoose from "mongoose";
import { chatClient, streamClient } from "../lib/stream.js";
import Invitation from "../models/Invitation.js";
import Organization from "../models/Organization.js";
import Problem from "../models/Problem.js";
import Session from "../models/Session.js";
import User from "../models/User.js";

// Admin: Create organization
export const createOrganization = async (req, res) => {
    try {
        const { clerkOrganizationId, name, description, imageUrl } = req.body;
        const adminId = req.user._id;
        const adminClerkId = req.user.clerkId;

        // Check if organization already exists
        const existingOrg = await Organization.findOne({ clerkOrganizationId });
        if (existingOrg) {
            return res.status(400).json({
                success: false,
                message: "Organization already exists",
            });
        }

        // Create new organization
        const organization = new Organization({
            clerkOrganizationId,
            name,
            description,
            imageUrl,
            adminId,
            adminClerkId,
            members: [
                {
                    userId: adminId,
                    clerkId: adminClerkId,
                    role: "admin",
                    joinedAt: new Date(),
                },
            ],
        });

        await organization.save();

        // Update user's organizations array
        await User.findByIdAndUpdate(adminId, {
            $push: {
                organizations: {
                    organizationId: clerkOrganizationId,
                    organizationName: name,
                    organizationImageUrl: imageUrl,
                    role: "admin",
                    isPrimary: false,
                },
            },
        });

        res.status(201).json({
            success: true,
            message: "Organization created successfully",
            organization,
        });
    } catch (error) {
        console.error("Error creating organization:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Admin: Get all organizations where user is admin
export const getAdminOrganizations = async (req, res) => {
    try {
        const adminId = req.user._id;

        const organizations = await Organization.find({
            adminId,
            isActive: true,
        }).populate({
            path: "members.userId",
            model: "User",
            select: "name email profileImage"
        })
            .populate({
                path: "problems.problemId",
                model: "Problem",
                select: "title _id description category difficulty"
            })

        res.status(200).json({
            success: true,
            organizations,
        });
    } catch (error) {
        console.error("Error getting admin organizations:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Admin: Add problem to organization
export const addProblemToOrganization = async (req, res) => {
    try {
        const { organizationId, problemId } = req.body;
        const userId = req.user._id;

        // Check if organization exists and user is admin
        const organization = await Organization.findById({ _id: organizationId });
        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        if (organization.adminId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Only admin can add problems",
            });
        }

        // Check if problem exists
        const problem = await Problem.findById(problemId);
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        // Check if problem already added
        const existingProblem = organization.problems.find(
            (p) => p.problemId.toString() === problemId
        );
        if (existingProblem) {
            return res.status(400).json({
                success: false,
                message: "Problem already added to organization",
            });
        }

        // Add problem to organization
        organization.problems.push({
            problemId,
            addedBy: userId,
            difficulty: problem.difficulty.toLowerCase(),
        });

        await organization.save();

        res.status(200).json({
            success: true,
            message: "Problem added to organization successfully",
            organization,
        });
    } catch (error) {
        console.error("Error adding problem to organization:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Admin: Get organization members
export const getOrganizationMembers = async (req, res) => {
    try {
        const { organizationId } = req.params;
        const userId = req.user._id;

        // Check if organization exists and user is admin
        const organization = await Organization.findById({ _id: organizationId }).populate(
            "members.userId",
            "name email profileImage clerkId"
        );

        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        if (organization.adminId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Only admin can view members",
            });
        }

        res.status(200).json({
            success: true,
            members: organization.members,
        });
    } catch (error) {
        console.error("Error getting organization members:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Admin: Remove member from organization
export const removeMemberFromOrganization = async (req, res) => {
    try {
        const { organizationId, memberId } = req.params;
        const adminId = req.user._id;

        // Check if organization exists and user is admin
        const organization = await Organization.findById({ _id: organizationId });
        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        if (organization.adminId.toString() !== adminId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Only admin can remove members",
            });
        }

        // Prevent removing admin
        const member = organization.members.find(
            (m) => m.userId.toString() === memberId
        );
        if (member && member.role === "admin") {
            return res.status(400).json({
                success: false,
                message: "Cannot remove admin from organization",
            });
        }

        // Remove member
        organization.members = organization.members.filter(
            (m) => m.userId.toString() !== memberId
        );

        await organization.save();

        // Remove organization from user's organizations array
        await User.findByIdAndUpdate(memberId, {
            $pull: {
                organizations: { organizationId: organization.clerkOrganizationId },
            },
        });

        res.status(200).json({
            success: true,
            message: "Member removed from organization successfully",
        });
    } catch (error) {
        console.error("Error removing member from organization:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Admin: Invite member to organization
export const inviteMemberToOrganization = async (req, res) => {
    try {
        const { organizationId, email, message } = req.body;
        const inviterId = req.user._id;
        const inviterClerkId = req.user.clerkId;


        // Check if organization exists and user is admin
        const organization = await Organization.findById({ _id: new mongoose.Types.ObjectId(organizationId) });
        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }


        if (organization.adminId.toString() !== inviterId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Only admin can invite members",
            });
        }

        // Find user by email
        const inviteeUser = await User.findOne({ email });
        if (!inviteeUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }


        // Check if user is already a member
        const existingMember = organization.members.find(
            (m) => m.userId.toString() === inviteeUser._id.toString()
        );
        if (existingMember) {
            return res.status(400).json({
                success: false,
                message: "User is already a member of this organization",
            });
        }


        // Check for existing pending invitation
        const existingInvitation = await Invitation.findOne({
            organizationId,
            inviteeId: inviteeUser._id,
            status: "pending",
        });

        if (existingInvitation) {
            return res.status(400).json({
                success: false,
                message: "User already has a pending invitation",
            });
        }

        // Create invitation
        const invitation = new Invitation({
            organizationId,
            inviteeId: inviteeUser._id,
            inviteeClerkId: inviteeUser.clerkId,
            inviterId,
            inviterClerkId,
            message,
        });

        await invitation.save();

        res.status(201).json({
            success: true,
            message: "Invitation sent successfully",
            invitation,
        });
    } catch (error) {
        console.error("Error inviting member:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// User: Get pending invitations
export const getPendingInvitations = async (req, res) => {
    try {
        const userId = req.user._id;

        const invitations = await Invitation.find({
            inviteeId: userId,
            status: "pending",
            expiresAt: { $gt: new Date() },
        }).populate("organizationId", "name description imageUrl");

        res.status(200).json({
            success: true,
            invitations,
        });
    } catch (error) {
        console.error("Error getting invitations:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// User: Respond to invitation
export const respondToInvitation = async (req, res) => {
    try {
        const { invitationId } = req.params;
        const { action } = req.body; // 'accept' or 'reject'
        const userId = req.user._id;

        const invitation = await Invitation.findById(invitationId).populate(
            "organizationId"
        );

        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: "Invitation not found",
            });
        }

        if (invitation.inviteeId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized",
            });
        }

        if (invitation.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: "Invitation already processed",
            });
        }

        if (invitation.expiresAt < new Date()) {
            invitation.status = "cancelled";
            await invitation.save();
            return res.status(400).json({
                success: false,
                message: "Invitation has expired",
            });
        }

        if (action === "accept") {
            // Add user to organization
            const organization = invitation.organizationId;
            organization.members.push({
                userId: invitation.inviteeId,
                clerkId: invitation.inviteeClerkId,
                role: "member",
                joinedAt: new Date(),
            });

            await organization.save();

            // Add organization to user's organizations array
            await User.findByIdAndUpdate(userId, {
                $push: {
                    organizations: {
                        organizationId: organization.clerkOrganizationId,
                        organizationName: organization.name,
                        organizationImageUrl: organization.imageUrl,
                        role: "member",
                        isPrimary: false,
                    },
                },
            });

            invitation.status = "accepted";
            await invitation.save();

            res.status(200).json({
                success: true,
                message: "Invitation accepted successfully",
            });
        } else if (action === "reject") {
            invitation.status = "rejected";
            await invitation.save();

            res.status(200).json({
                success: true,
                message: "Invitation rejected",
            });
        } else {
            return res.status(400).json({
                success: false,
                message: "Invalid action",
            });
        }
    } catch (error) {
        console.error("Error responding to invitation:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// User: Get user organizations
export const getUserOrganizations = async (req, res) => {
    try {
        const userId = req.user._id;

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        // Get organizations where user is a member
        const organizations = await Organization.find({
            "members.userId": userId,
            isActive: true,
        }).populate({
            path: "problems.problemId",
            model: "Problem",
            select: "title difficulty category description",
        });

        res.status(200).json({
            success: true,
            organizations,
        });
    } catch (error) {
        console.error("Error getting user organizations:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// User: Get organization problems
export const getOrganizationProblems = async (req, res) => {
    try {
        const { organizationId } = req.params;
        const userId = req.user._id;

        // Check if user is a member of the organization
        const organization = await Organization.findById({ _id: organizationId })
            .populate({
                path: "problems.problemId",
                model: "Problem",
                select: "title difficulty category description",
            });

        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        const isMember = organization.members.some(
            (m) => m.userId.toString() === userId.toString()
        );

        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this organization",
            });
        }

        res.status(200).json({
            success: true,
            problems: organization.problems,
        });
    } catch (error) {
        console.error("Error getting organization problems:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Admin: Create session for organization problem
export const createOrganizationSession = async (req, res) => {
    try {
        const { organizationId, problemId } = req.body;
        const userId = req.user._id;
        const clerkId = req.user.clerkId;

        // Check if user is admin of the organization
        const organization = await Organization.findById(organizationId);
        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        // Check if user is admin
        if (organization.adminId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Only admin can create sessions for organization",
            });
        }

        // Find the problem in organization
        const orgProblem = organization.problems.find(
            (p) => p.problemId.toString() === problemId
        );

        if (!orgProblem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found in organization",
            });
        }

        // Get problem details
        const problem = await Problem.findById(problemId);
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        // Check if there's already an active session for this problem
        const existingActiveSession = await Session.findOne({
            organizationId,
            problemId,
            status: "active",
        });

        if (existingActiveSession) {
            return res.status(400).json({
                success: false,
                message: "There's already an active session for this problem",
                existingSession: existingActiveSession,
            });
        }

        // Create session
        const callId = `session_${Date.now()}_${Math.random()
            .toString(36)
            .substring(7)}`;

        const session = await Session.create({
            problem: problem.title,
            difficulty: orgProblem.difficulty,
            host: userId,
            callId,
            organizationId,
            problemId,
        });

        // Add session to organization's sessions list
        organization.sessions.push({
            sessionId: session._id,
            createdBy: userId,
        });

        await organization.save();

        // 1. Create the Stream video call
        await streamClient.video.call("default", callId).getOrCreate({
            data: {
                created_by_id: clerkId,
                custom: {
                    problem: problem.title,
                    difficulty: orgProblem.difficulty,
                    sessionId: session._id.toString(),
                    organizationId: organizationId.toString()
                },
            },
        });

        // 2. *** CRITICAL FIX: Create the chat channel ***
        const channel = chatClient.channel("messaging", callId, {
            name: `${problem.title} Session - ${organization.name}`,
            created_by_id: clerkId,
            members: [clerkId],
            sessionId: session._id.toString(),
            organizationId: organizationId.toString(),
        });

        try {
            // This line explicitly creates the channel on Stream's servers.
            await channel.create();
            console.log(`Stream Chat channel created successfully: ${callId}`);
        } catch (channelError) {
            console.error(`Failed to create Stream Chat channel: ${callId}`, channelError);
            // It's good practice to clean up the database session if channel creation fails
            await Session.findByIdAndDelete(session._id);
            return res.status(500).json({
                success: false,
                message: "Failed to create chat session. Please try again.",
                error: channelError.message,
            });
        }

        // 3. Only after successful channel creation, save the session to the organization and respond.
        organization.sessions.push({
            sessionId: session._id,
            createdBy: userId,
        });

        await organization.save();

        res.status(201).json({
            success: true,
            message: "Session created successfully",
            session,
        });
    } catch (error) {
        console.error("Error creating organization session:", error);

        // Handle unique constraint error (duplicate active session)
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: "There's already an active session for this problem in this organization",
            });
        }

        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Get active sessions for organization
export const getOrganizationActiveSessions = async (req, res) => {
    try {
        const { organizationId } = req.params;
        const userId = req.user._id;

        // Check if user is a member of the organization
        const organization = await Organization.findById(organizationId);
        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found",
            });
        }

        const isMember = organization.members.some(
            (m) => m.userId.toString() === userId.toString()
        );

        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this organization",
            });
        }

        // Get active sessions for this organization
        const activeSessions = await Session.find({
            organizationId,
            status: "active",
        })
            .populate("host", "name email profileImage clerkId")
            .populate("participant", "name email profileImage clerkId")
            .populate("problemId", "title category description")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            sessions: activeSessions,
        });
    } catch (error) {
        console.error("Error getting organization sessions:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

// Member: Join organization session
export const joinOrganizationSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = req.user._id;
        const clerkId = req.user.clerkId;

        // Find the session
        const session = await Session.findById(sessionId)
            .populate('host participant')
            .populate('organizationId', 'name members');

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Session not found",
            });
        }

        if (session.status !== "active") {
            return res.status(400).json({
                success: false,
                message: "Cannot join a completed session",
            });
        }

        // Check if user is a member of the organization
        const organization = session.organizationId;
        const isMember = organization.members.some(
            (m) => m.userId.toString() === userId.toString()
        );

        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this organization",
            });
        }

        // Check if session is already full
        if (session.participant) {
            return res.status(409).json({
                success: false,
                message: "Session is already full",
            });
        }

        // Check if user is the host
        if (session.host._id.toString() === userId.toString()) {
            return res.status(400).json({
                success: false,
                message: "Host cannot join their own session as participant",
            });
        }

        // Get the participant user from database
        const participantUser = await User.findById(userId);
        if (!participantUser) {
            return res.status(404).json({
                success: false,
                message: "Participant user not found",
            });
        }

        // Ensure user exists in Stream Chat
        try {
            await chatClient.queryUsers({ id: clerkId });
        } catch (streamError) {
            // If user doesn't exist in Stream, create them
            console.log(`User ${clerkId} not found in Stream, creating...`);

            await chatClient.upsertUser({
                id: clerkId,
                name: participantUser.name,
                image: participantUser.profileImage,
            });
        }

        // Update session with participant
        session.participant = userId;
        await session.save();

        // Add user to the channel
        const channel = chatClient.channel("messaging", session.callId);
        await channel.addMembers([clerkId]);

        res.status(200).json({
            success: true,
            message: "Successfully joined organization session",
            session,
        });
    } catch (error) {
        console.error("Error joining organization session:", error);

        if (error.message.includes("UpdateChannel failed")) {
            return res.status(500).json({
                success: false,
                message: "Failed to join chat. Please try again.",
            });
        }

        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};