import axios from "axios";

const BASE_URL = "http://localhost:8000/api/";
const ACCESS = "sf_access";
const REFRESH = "sf_refresh";

// Tokens live in localStorage so you stay signed in after a refresh. (Fine for a local app;
// a public site would use httpOnly cookies instead.)
export const tokens = {
  get access() { return localStorage.getItem(ACCESS); },
  get refresh() { return localStorage.getItem(REFRESH); },
  set(access, refresh) {
    if (access) localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

const api = axios.create({ baseURL: BASE_URL });

api.interceptors.request.use((config) => {
  if (tokens.access) config.headers.Authorization = `Bearer ${tokens.access}`;
  return config;
});

// One refresh at a time: requests that fail together wait for the same new token.
let refreshing = null;
const refreshAccess = () => {
  if (!refreshing) {
    refreshing = axios
      .post(`${BASE_URL}auth/refresh/`, { refresh: tokens.refresh })
      .then((res) => {
        tokens.set(res.data.access, res.data.refresh); // refresh tokens rotate
        return res.data.access;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
};

const isAuthCall = (url = "") => /^auth\/(login|register|refresh)\//.test(url);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && config && !config._retried && !isAuthCall(config.url)) {
      config._retried = true;
      try {
        if (!tokens.refresh) throw new Error("no refresh token");
        const access = await refreshAccess();
        config.headers.Authorization = `Bearer ${access}`;
        return api(config);
      } catch {
        tokens.clear();
        window.dispatchEvent(new Event("sf:signed-out")); // AuthProvider sends you to the login page
      }
    }
    return Promise.reject(error);
  }
);

export default api;
