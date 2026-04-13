import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("fmc_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("fmc_token");
      window.dispatchEvent(new Event("auth:expired"));
      setTimeout(() => { window.location.href = "/login"; }, 2000);
    }
    if (!err.response?.data?.message) {
      const FRIENDLY = {
        "Network Error": "Cannot connect to server. Please check your connection.",
        "429": "Too many requests. Please slow down.",
        "500": "Something went wrong on the server. Please try again.",
      };
      const friendly = FRIENDLY[err.message] || FRIENDLY[String(err.response?.status)] || "Something went wrong.";
      if (err.response) err.response.data = { message: friendly };
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login:    (data) => api.post("/auth/login",    data),
  getMe:    ()     => api.get("/auth/me"),
};

export const issueAPI = {
  getAll:         (params)       => api.get("/issues",                { params }),
  getPublic:      (params)       => api.get("/public/issues",         { params }),
  getNearby:      (params)       => api.get("/issues/nearby",         { params }),
  getAnalytics:   ()             => api.get("/issues/analytics"),
  getById:        (id)           => api.get(`/issues/${id}`),
  getAuditLog:    (id)           => api.get(`/issues/${id}/audit`),
  create:         (data)         => api.post("/issues",               data),
  upvote:         (id)           => api.patch(`/issues/${id}/upvote`),
  assign:         (id, workerId) => api.patch(`/issues/${id}/assign`, { workerId }),
  bulkAssign:     (issueIds, workerId) => api.post("/issues/bulk-assign", { issueIds, workerId }),
  updateStatus:   (id, data)     => api.patch(`/issues/${id}/status`, data),
  delete:         (id)           => api.delete(`/issues/${id}`),
  addComment:     (id, text)     => api.post(`/issues/${id}/comments`, { text }),
  checkDuplicate: (params)       => api.get("/issues/check-duplicate", { params }),
  rateIssue:      (id, data)     => api.post(`/issues/${id}/rate`,    data),
};

export const userAPI = {
  getWorkers:   ()     => api.get("/users/workers"),
  getStats:     ()     => api.get("/users/stats"),
  create:       (data) => api.post("/users",             data),
  toggle:       (id)   => api.patch(`/users/${id}/toggle`),
  exportCSV:    ()     => api.get("/users/export",       { responseType: "blob" }),
  getReputation: (id)  => api.get(`/users/${id}/reputation`),
};

export const notifAPI = {
  getAll:  ()   => api.get("/notifications"),
  readAll: ()   => api.patch("/notifications/read-all"),
  readOne: (id) => api.patch(`/notifications/${id}/read`),
};

export default api;
