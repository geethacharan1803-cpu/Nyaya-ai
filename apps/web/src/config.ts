export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://nyaya-ai-56be.onrender.com"
).replace(/\/$/, "");
