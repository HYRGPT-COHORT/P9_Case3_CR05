import axios from "axios";
 
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:9999";
 
const ProjectService = {
  // GET /api/projects/owner/{ownerId}
  async getProjectsByOwnerId(ownerId) {
    try {
      return await axios.get(`${API_BASE}/api/projects/owner/${ownerId}`);
    } catch (err) {
      if (err?.response?.status === 404) return { data: [] };
      throw err;
    }
  },
 
  // POST /api/projects
  createProject(payload) {
    return axios.post(`${API_BASE}/api/projects`, payload, {
      headers: { "Content-Type": "application/json" }
    });
  },
 
  // GET /api/projects/{projectId}/issues
  getIssuesByProjectId(projectId) {
    return axios.get(`${API_BASE}/api/projects/${projectId}/issues`);
  }
};
 
export default ProjectService;