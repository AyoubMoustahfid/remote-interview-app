import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL;
// Log base URL at runtime to help diagnose 404s (visible in browser console)
console.log("[API] baseURL:", API_BASE);

const axiosInstance = axios.create({
  baseURL: API_BASE,
  withCredentials: true, // by adding this field browser will send the cookies to server automatically, on every single req
});

export default axiosInstance;
