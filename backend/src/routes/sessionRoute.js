import express from "express";
import {
    createSession,
    endSession,
    getActiveSessions,
    getMyRecentSessions,
    getSessionById,
    joinSession,
} from "../controllers/sessionController.js";
import { protectRoute } from "../middleware/protectRoute.js";
import User from "../models/User.js";

const router = express.Router();

// Public endpoint to sync user from Clerk
router.post("/sync-user", async (req, res) => {
    try {
        const {
            clerkId,
            email,
            firstName,
            lastName,
            imageUrl,
            organizations = [], // Default to empty array
            primaryOrganizationId
        } = req.body;

        if (!clerkId) {
            return res.status(400).json({ message: "clerkId is required" });
        }

        // Validate email if provided
        if (email) {
            // Check if email is already taken by a different user
            const existingUserWithEmail = await User.findOne({
                email,
                clerkId: { $ne: clerkId }
            });

            if (existingUserWithEmail) {
                return res.status(409).json({
                    message: "This email is already associated with another account.",
                    suggestion: "Please use a different email address or contact support."
                });
            }
        } else {
            return res.status(400).json({ message: "email is required" });
        }

        // Process organizations from request
        const processedOrganizations = [];
        
        if (organizations && Array.isArray(organizations)) {
            // Process each organization from the request
            for (const org of organizations) {
                const processedOrg = {
                    organizationId: org.organizationId || '',
                    organizationName: org.organizationName || '',
                    organizationImageUrl: org.organizationImageUrl || '',
                    role: org.roleName || org.role || 'member', // Handle both roleName and role
                    isPrimary: org.isPrimary || false
                };
                
                // Validate required fields
                if (!processedOrg.organizationId || !processedOrg.organizationName) {
                    console.warn(`Skipping organization with missing data:`, org);
                    continue;
                }
                
                processedOrganizations.push(processedOrg);
            }
        }

        // Determine primary organization
        let finalPrimaryOrgId = primaryOrganizationId;
        
        // If primaryOrganizationId is provided, use it
        if (finalPrimaryOrgId) {
            // Ensure at least one organization is marked as primary
            const hasPrimary = processedOrganizations.some(org => 
                org.organizationId === finalPrimaryOrgId
            );
            
            if (hasPrimary) {
                // Update the matching organization to be primary
                processedOrganizations.forEach(org => {
                    org.isPrimary = org.organizationId === finalPrimaryOrgId;
                });
            } else if (processedOrganizations.length > 0) {
                // If primary doesn't exist in organizations, use first one
                finalPrimaryOrgId = processedOrganizations[0].organizationId;
                processedOrganizations[0].isPrimary = true;
            }
        } else if (processedOrganizations.length > 0) {
            // No primary specified, check if any org is marked as primary
            const primaryOrg = processedOrganizations.find(org => org.isPrimary);
            
            if (primaryOrg) {
                finalPrimaryOrgId = primaryOrg.organizationId;
            } else {
                // No primary specified, use first one
                finalPrimaryOrgId = processedOrganizations[0].organizationId;
                processedOrganizations[0].isPrimary = true;
            }
        }

        // Find existing user
        const existingUser = await User.findOne({ clerkId });

        let finalOrganizations = processedOrganizations;
        let finalPrimaryOrganizationId = finalPrimaryOrgId;

        // If user exists, merge organizations intelligently
        if (existingUser) {
            // console.log('Existing user found, merging organizations...');
            
            // Create a map of new organizations by organizationId for quick lookup
            const newOrgsMap = new Map();
            processedOrganizations.forEach(org => {
                newOrgsMap.set(org.organizationId, org);
            });

            // Start with existing organizations, updating where new data exists
            const mergedOrganizations = existingUser.organizations.map(existingOrg => {
                const newOrg = newOrgsMap.get(existingOrg.organizationId);
                
                if (newOrg) {
                    // Organization exists in both, merge with new data taking precedence
                    newOrgsMap.delete(existingOrg.organizationId);
                    
                    return {
                        ...existingOrg,
                        ...newOrg,
                        // Preserve isPrimary if it was set in new data, otherwise keep existing
                        isPrimary: newOrg.isPrimary !== undefined ? newOrg.isPrimary : existingOrg.isPrimary
                    };
                }
                
                // Keep existing organization unchanged
                return existingOrg;
            });

            // Add any new organizations that weren't in the existing list
            newOrgsMap.forEach(newOrg => {
                mergedOrganizations.push(newOrg);
            });

            // Ensure only one organization is marked as primary
            const primaryCount = mergedOrganizations.filter(org => org.isPrimary).length;
            
            if (primaryCount > 1) {
                // Multiple primaries - reset all and use the specified primary or first
                mergedOrganizations.forEach(org => {
                    org.isPrimary = org.organizationId === finalPrimaryOrgId;
                });
                
                // If no org matches finalPrimaryOrgId, use first one
                const hasValidPrimary = mergedOrganizations.some(org => org.organizationId === finalPrimaryOrgId);
                if (!hasValidPrimary && mergedOrganizations.length > 0) {
                    mergedOrganizations[0].isPrimary = true;
                    finalPrimaryOrganizationId = mergedOrganizations[0].organizationId;
                }
            } else if (primaryCount === 0 && mergedOrganizations.length > 0) {
                // No primary set, use specified primary or first one
                const targetOrgId = finalPrimaryOrgId || mergedOrganizations[0].organizationId;
                const targetOrg = mergedOrganizations.find(org => org.organizationId === targetOrgId);
                
                if (targetOrg) {
                    targetOrg.isPrimary = true;
                    finalPrimaryOrganizationId = targetOrg.organizationId;
                } else if (mergedOrganizations.length > 0) {
                    mergedOrganizations[0].isPrimary = true;
                    finalPrimaryOrganizationId = mergedOrganizations[0].organizationId;
                }
            }

            finalOrganizations = mergedOrganizations;
            
            // Update final primary ID based on merged data
            const primaryOrg = finalOrganizations.find(org => org.isPrimary);
            if (primaryOrg) {
                finalPrimaryOrganizationId = primaryOrg.organizationId;
            }
        }

        // Prepare update data
        const updateData = {
            clerkId,
            email,
            name: `${firstName || ""} ${lastName || ""}`.trim() || 'Unnamed User',
            profileImage: imageUrl || "",
            organizations: finalOrganizations,
            primaryOrganizationId: finalPrimaryOrganizationId,
            updatedAt: new Date()
        };

        // Use findOneAndUpdate with upsert
        const user = await User.findOneAndUpdate(
            { clerkId },
            updateData,
            {
                upsert: true,
                new: true,
                runValidators: true,
                setDefaultsOnInsert: true,
                // Handle potential duplicate email on upsert
                context: 'query'
            }
        );

        // console.log(`User ${user._id} synced successfully with ${finalOrganizations.length} organizations`);

        res.status(200).json({
            success: true,
            user: {
                _id: user._id,
                clerkId: user.clerkId,
                email: user.email,
                name: user.name,
                profileImage: user.profileImage,
                organizations: user.organizations,
                primaryOrganizationId: user.primaryOrganizationId,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt
            },
            message: "User synced successfully",
            stats: {
                organizationsCount: finalOrganizations.length,
                hasPrimaryOrganization: !!finalPrimaryOrganizationId
            }
        });
    } catch (error) {
        console.error("Error in sync-user route:", error.message);
        console.error("Error details:", error);

        // Handle specific errors
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(val => val.message);
            return res.status(400).json({
                success: false,
                message: "Validation Error",
                errors: messages
            });
        }

        if (error.code === 11000) {
            if (error.keyPattern && error.keyPattern.email) {
                return res.status(409).json({
                    success: false,
                    message: "Email already in use",
                    error: "This email address is already associated with another account"
                });
            }
            
            if (error.keyPattern && error.keyPattern.clerkId) {
                return res.status(409).json({
                    success: false,
                    message: "User ID conflict",
                    error: "This user ID is already registered"
                });
            }
        }

        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred while processing your request'
        });
    }
});

// Protected routes
router.post("/", protectRoute, createSession);
router.get("/active", protectRoute, getActiveSessions);
router.get("/my-recent", protectRoute, getMyRecentSessions);

router.get("/:id", protectRoute, getSessionById);
router.post("/:id/join", protectRoute, joinSession);
router.post("/:id/end", protectRoute, endSession);

export default router;
