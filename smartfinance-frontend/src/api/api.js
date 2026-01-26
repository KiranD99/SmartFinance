import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000/api/",
});

// 🔓 DEV MODE: do NOT attach tokens yet
api.interceptors.request.use(
  (config) => {
    // const token = localStorage.getItem("access_token");
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => Promise.reject(error)
);

// 🔓 DEV MODE: do NOT redirect on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn("401 Unauthorized (dev mode)");
    }
    return Promise.reject(error);
  }
);

export default api;
