import { clerkClient } from '@clerk/express';
import { Inngest } from "inngest";
import User from "../models/User.js";
import { connectDB } from "./db.js";
import { deleteStreamUser, upsertStreamUser } from "./stream.js";

export const inngest = new Inngest({ id: "talent-iq" });

const syncUser = inngest.createFunction(
  { id: "sync-user" },
  { event: "clerk/user.created" },
  async ({ event }) => {
    await connectDB();
    console.log('data', event.data)
    const { id, email_addresses, first_name, last_name, image_url } = event.data;

    // Initialize Clerk client
    const clerk = clerkClient();
    
    // Fetch user's organization memberships
    let organizationId = null;
    let role = null;
    
    try {
      const organizationMemberships = await clerk.users.getOrganizationMembershipList({
        userId: id,
      });
      
      // Get the first organization (or find admin's organization)
      if (organizationMemberships.data && organizationMemberships.data.length > 0) {
        // If you want the admin's organization, you might need to filter by role
        const adminOrganization = organizationMemberships.data.find(membership => 
          membership.role === 'org:admin' || membership.role === 'admin'
        );
        
        organizationId = adminOrganization ? adminOrganization.organization.id : organizationMemberships.data[0].organization.id;
        role = adminOrganization ? adminOrganization.role : organizationMemberships.data[0].role;
      }
    } catch (error) {
      console.error('Error fetching organization memberships:', error);
    }

    const newUser = {
      clerkId: id,
      email: email_addresses[0]?.email_address,
      name: `${first_name || ""} ${last_name || ""}`,
      profileImage: image_url,
      organizationId: organizationId, // Save organization ID to your User model
      role: role // Save role if needed
    };

    await User.create(newUser);

    await upsertStreamUser({
      id: newUser.clerkId.toString(),
      name: newUser.name,
      image: newUser.profileImage,
    });
  }
);

const deleteUserFromDB = inngest.createFunction(
  { id: "delete-user-from-db" },
  { event: "clerk/user.deleted" },
  async ({ event }) => {
    await connectDB();

    const { id } = event.data;
    await User.deleteOne({ clerkId: id });

    await deleteStreamUser(id.toString());
  }
);

export const functions = [syncUser, deleteUserFromDB];
