import axiosInstance from "../lib/axios";

export const organizationApi = {
    // Admin endpoints
    createOrganization: async (data) => {
        const response = await axiosInstance.post("/organizations", data)
        return response.data
    },
    getAdminOrganizations: async () => {
        const response = await axiosInstance.get("/organizations/admin")
        return response.data
    },
    addProblemToOrganization: async (data) => {
        const response = await axiosInstance.post("/organizations/add-problem", data)
        return response.data
    },
    getOrganizationMembers: async (organizationId) => {
        const response = await axiosInstance.get(`/organizations/${organizationId}/members`)
        return response.data
    },
    removeMemberFromOrganization: async (organizationId, memberId) => {
        const response = await axiosInstance.delete(`/organizations/${organizationId}/members/${memberId}`)
        return response.data
    },
    inviteMember: async (data) => {
        const response = await axiosInstance.post("/organizations/invite", data)
        return response.data
    },

    // New session-related functions
    getOrganizationActiveSessions: async (organizationId) => {
        const response = await axiosInstance.get(`/organizations/${organizationId}/sessions/active`)
        return response.data
    },
    joinOrganizationSession: async (sessionId) => {
        const response = await axiosInstance.post(`/organizations/sessions/${sessionId}/join`)
        return response.data
    },
    createOrganizationSession: async (data) => {
        const response = await axiosInstance.post("/organizations/create-session", data)
        return response.data
    },

    // User endpoints
    getPendingInvitations: async () => {
        const response = await axiosInstance.get("/organizations/invitations/pending")
        return response.data
    },
    respondToInvitation: async (invitationId, action) => {
        const response = await axiosInstance.post(`/organizations/invitations/${invitationId}/respond`, { action })
        return response.data
    },
    getUserOrganizations: async () => {
        const response = await axiosInstance.get("/organizations/user/organizations")
        return response.data
    },
    getOrganizationProblems: async (organizationId) => {
        const response = await axiosInstance.get(`/organizations/${organizationId}/problems`)
        return response.data
    },
};