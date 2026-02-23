import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:9999";

const IssueService = {
  // GET /api/issues/project/{projectId}
  getIssuesByProjectId(projectId) {
    return axios.get(`${API_BASE}/api/issues/project/${projectId}`);
  },

  // GET /api/issues/owner/{ownerId}
  async getIssuesByOwnerId(ownerId) {
    try {
      return await axios.get(`${API_BASE}/api/issues/owner/${ownerId}`);
    } catch (err) {
      // If backend returns 404 for "no issues found", treat as empty list
      if (err?.response?.status === 404) return { data: [] };
      throw err;
    }
  },

  // GET /api/issues/assignee/{assigneeId}
  async getIssuesByAssigneeId(assigneeId) {
    try {
      return await axios.get(`${API_BASE}/api/issues/assignee/${assigneeId}`);
    } catch (err) {
      // If backend returns 404 for "no issues found", treat as empty list
      if (err?.response?.status === 404) return { data: [] };
      throw err;
    }
  },

  // GET /api/issues/{id}
  getIssueById(id) {
    return axios.get(`${API_BASE}/api/issues/${id}`);
  },

  // PUT /api/issues/{id}
  updateIssue(id, payload) {
    return axios.put(`${API_BASE}/api/issues/${id}`, payload, {
      headers: { "Content-Type": "application/json" }
    });
  },

  // POST /api/issues
  createIssue(payload) {
    return axios.post(`${API_BASE}/api/issues`, payload, {
      headers: { "Content-Type": "application/json" }
    });
  }
};

export default IssueService;
