// protectRoute.js
import { requireAuth } from "@clerk/express";
import User from "../models/User.js";

export const protectRoute = [
  // Wrap requireAuth in a function that catches errors
  (req, res, next) => {
    requireAuth()(req, res, (err) => {
      if (err) {
        // console.error("Clerk auth error:", err);
        return res.status(401).json({ 
          message: "Unauthorized", 
          error: err.message 
        });
      }
      next();
    });
  },
  async (req, res, next) => {
    try {
      // console.log("protectRoute - checking auth...");
      const auth = req.auth ? req.auth() : null;
      
      if (!auth) {
        // console.log("No auth object found");
        return res.status(401).json({ message: "Unauthorized - no auth" });
      }

      const clerkId = auth.userId;
      // console.log("protectRoute - clerkId:", clerkId);

      if (!clerkId) {
        // console.log("No clerkId found");
        return res.status(401).json({ message: "Unauthorized - invalid token" });
      }

      // Try to find user by clerkId first (preferred method)
      let user = await User.findOne({ clerkId });
      // console.log("protectRoute - user found by clerkId:", !!user);

      if (user) {
        // User exists with this clerkId, attach to request
        req.user = user;
        // console.log("User found, attaching to request:", user._id);
        return next();
      }

      // User doesn't exist by clerkId, check if they exist by email
      // console.log("User not found by clerkId, checking by email...");
      
      // Get user info from Clerk
      const userEmail = auth.sessionClaims?.email || 
                       auth.user?.primaryEmailAddress?.emailAddress ||
                       null;
      
      if (userEmail) {
        // Check if a user with this email already exists
        const existingUserByEmail = await User.findOne({ email: userEmail });
        
        if (existingUserByEmail) {
          // Email exists but with a different clerkId
          // console.log("User exists with this email but different clerkId:", existingUserByEmail.clerkId);
          
          // This is a tricky situation - we need to decide what to do:
          // Option 1: Update the existing user with new clerkId (if it's the same person)
          // Option 2: Create a new user with a modified email
          // Option 3: Return an error
          
          // Let's go with Option 1 - update the existing user with new clerkId
          // This assumes it's the same person using a different authentication method
          // console.log("Updating existing user with new clerkId...");
          
          user = await User.findOneAndUpdate(
            { email: userEmail },
            { 
              clerkId: clerkId,
              name: `${auth.user?.firstName || ''} ${auth.user?.lastName || ''}`.trim() || existingUserByEmail.name,
              profileImage: auth.user?.imageUrl || existingUserByEmail.profileImage
            },
            { new: true, runValidators: true }
          );
          
          // console.log("User updated with new clerkId:", user._id);
        } else {
          // No user exists with this email, create new one
          // console.log("Creating new user...");
          
          const userName = `${auth.user?.firstName || ''} ${auth.user?.lastName || ''}`.trim() || 
                          auth.sessionClaims?.name || 
                          'Unknown User';
          
          user = new User({
            clerkId,
            email: userEmail,
            name: userName,
            profileImage: auth.user?.imageUrl || '',
            // Add any other default fields you need
          });
          
          await user.save();
          // console.log("New user created:", user._id);
        }
      } else {
        // No email available from Clerk - create user with placeholder email
        // console.log("No email available from Clerk, creating user with placeholder...");
        
        const userName = `${auth.user?.firstName || ''} ${auth.user?.lastName || ''}`.trim() || 
                        auth.sessionClaims?.name || 
                        'Unknown User';
        
        // Create a unique placeholder email based on clerkId
        const placeholderEmail = `${clerkId.replace(/[^a-zA-Z0-9]/g, '_')}@placeholder.com`;
        
        user = new User({
          clerkId,
          email: placeholderEmail,
          name: userName,
          profileImage: auth.user?.imageUrl || '',
        });
        
        await user.save();
        // console.log("User created with placeholder email:", user._id);
      }

      // Attach user to request
      req.user = user;
      next();
    } catch (error) {
      // console.error("Error in protectRoute middleware", error);
      
      // Handle specific MongoDB errors
      if (error.code === 11000) {
        if (error.keyPattern && error.keyPattern.email) {
          // Duplicate email error
          // console.error("Duplicate email error - trying alternative approach");
          
          // Try to find the user by clerkId as fallback
          const auth = req.auth ? req.auth() : null;
          if (auth && auth.userId) {
            const fallbackUser = await User.findOne({ clerkId: auth.userId });
            if (fallbackUser) {
              req.user = fallbackUser;
              // console.log("Using fallback user found by clerkId:", fallbackUser._id);
              return next();
            }
          }
          
          return res.status(409).json({ 
            message: "Account conflict detected. Please contact support.",
            error: "Email already in use by another account"
          });
        } else if (error.keyPattern && error.keyPattern.clerkId) {
          // Duplicate clerkId error
          return res.status(409).json({ 
            message: "Account conflict detected.",
            error: "User ID already exists"
          });
        }
      }
      
      res.status(500).json({ 
        message: "Internal Server Error", 
        error: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred'
      });
    }
  },
];