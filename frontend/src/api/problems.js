import axiosInstance from "../lib/axios";

export const problemsApi = {
    generateProblems: async (userId, topic) => {
        const response = await axiosInstance.post("/problem/generate", { userId, topic });
        return response.data;
    },

    getUserProblems: async (clerkId) => {
        const response = await axiosInstance.get(`/problem/user/${clerkId}`);
        return response.data;
    },

    getProblemByTitle: async (title) => {
        const response = await axiosInstance.get(`/problem/${encodeURIComponent(title)}`)
        return response.data
    }
};
