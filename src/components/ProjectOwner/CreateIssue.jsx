import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ProjectService from "../Services/ProjectService";
import IssueService from "../Services/IssueService";
import { getAllUsers } from "../Services/UserService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader, OwnerSidebar } from "../Common/NavBar";
 
// Header and Sidebar provided by Common/OwnerLayout
 
function toNumberOrNull(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
 
export default function CreateIssue() {
  const { user, logout: onLogout } = useAuth();
  const navigate = useNavigate();
 
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
 
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [issuesCreatedCount, setIssuesCreatedCount] = useState(0);
 
  const [form, setForm] = useState({
    summary: "",
    project: "",
    description: "",
    priority: "",
    type: "",
    assignee: "",
    tags: "",
    sprint: "",
    storyPoint: "",
    status: ""
  });
 
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const ownerId = user?.userId ?? user?.id;
        if (ownerId == null || ownerId === "") {
          // User not available yet; skip network calls and show empty lists
          if (!alive) return;
          setProjects([]);
          setUsers([]);
          setIssuesCreatedCount(0);
          setLoading(false);
          return;
        }
        const [pRes, uRes, iRes] = await Promise.all([
          ProjectService.getProjectsByOwnerId(ownerId),
          getAllUsers(),
          IssueService.getIssuesByOwnerId(ownerId)
        ]);
        if (!alive) return;
        const extractArray = (resp) => {
          const d = resp?.data;
          if (!d) return [];
          if (Array.isArray(d)) return d;
          if (Array.isArray(d.content)) return d.content;
          if (Array.isArray(d.projects)) return d.projects;
          return [];
        };

        const p = extractArray(pRes);
        setProjects(p);
        const us = uRes.data || [];
        setUsers(us);
        setIssuesCreatedCount(extractArray(iRes).length);
        if (p?.[0]?.id != null) setForm((f) => ({ ...f, project: String(p[0].id) }));
      } catch (e) {
        if (!alive) return;
        console.error('CreateIssue: load failed', e);
        const serverMsg = e?.response?.data || e?.message || "Failed to load projects or users";
        setError(typeof serverMsg === "string" ? serverMsg : JSON.stringify(serverMsg));
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    }
    load();
    return () => (alive = false);
  }, [user?.userId, user?.id]);
 
  const isValid = useMemo(() => {
    if (!form.summary || String(form.summary).trim().length === 0) return false;
    if (String(form.summary).length > 150) return false;
    if (!form.project) return false;
    if (form.storyPoint && isNaN(Number(form.storyPoint))) return false;
    return true;
  }, [form]);

  if (loading) {
    return (
      <div className="vh-100 d-flex">
        <OwnerSidebar
          user={user}
          projectsCount={projects?.length || 0}
          issuesCreatedCount={issuesCreatedCount}
          onLogout={onLogout}
        />
        <div className="flex-grow-1 d-flex flex-column">
          <OwnerHeader />
          <div className="flex-grow-1 p-3 bg-light overflow-auto">
            <div className="container-fluid">
              <div className="alert alert-info">Loading...</div>
            </div>
          </div>
        </div>
      </div>
    );
  }
 
  const handleChange = (k, v) => setForm((s) => ({ ...s, [k]: v }));
 
  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!isValid) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        project: Number(form.project),
        summary: String(form.summary),
        description: form.description || "",
        priority: form.priority || "",
        type: form.type || null,
        assignee: form.assignee ? Number(form.assignee) : null,
        tags: form.tags || null,
        sprint: form.sprint || null,
        status: form.status || null,
        storyPoint: toNumberOrNull(form.storyPoint),
        createdBy: user?.userId ?? null
      };
 
      await IssueService.createIssue(payload);
      setSuccessMsg("Issue created successfully");
      setTimeout(() => {
        navigate("/owner/dashboard", { state: { refresh: true } });
      }, 800);
    } catch (err) {
      const serverMsg = err?.response?.data || err?.message || "Create failed";
      setError(typeof serverMsg === "string" ? serverMsg : JSON.stringify(serverMsg));
    } finally {
      setSubmitting(false);
    }
  };
 
  return (
    <div className="vh-100 d-flex">
      <OwnerSidebar
        user={user}
        projectsCount={projects?.length || 0}
        issuesCreatedCount={issuesCreatedCount}
        onLogout={onLogout}
      />
 
      <div className="flex-grow-1 d-flex flex-column">
        <OwnerHeader />
 
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          <div className="container-fluid">
            <div className="row">
              <div className="col-12">
                <div className="py-3 border-bottom bg-warning-subtle">Create Issue</div>
              </div>
            </div>
 
            <div className="row mt-3">
              <div className="col-12">
                <div className="card p-4 form-card">
                  {error && <div className="alert alert-danger">{error}</div>}
                  {successMsg && <div className="alert alert-success">{successMsg}</div>}
 
                  <form onSubmit={handleSubmit}>
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label">Summary *</label>
                        <input
                          className="form-control"
                          value={form.summary}
                          onChange={(e) => handleChange("summary", e.target.value)}
                          maxLength={150}
                          required
                        />
                      </div>
 
                      <div className="col-md-6">
                        <label className="form-label">Type</label>
                        <select
                          className="form-select"
                          value={form.type}
                          onChange={(e) => handleChange("type", e.target.value)}
                        >
                          <option value="">Select type</option>
                          <option value="BUG">BUG</option>
                          <option value="STORY">STORY</option>
                          <option value="TASK">TASK</option>
                        </select>
                      </div>
 
                      <div className="col-md-6">
                        <label className="form-label">Project *</label>
                        <select
                          className="form-select"
                          value={form.project}
                          onChange={(e) => handleChange("project", e.target.value)}
                          required
                        >
                          <option value="">Select project</option>
                          {projects.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                              {p.name || p.projectName || `#${p.id}`}
                            </option>
                          ))}
                        </select>
                      </div>
 
                      <div className="col-md-6">
                        <label className="form-label">Priority</label>
                        <select
                          className="form-select"
                          value={form.priority}
                          onChange={(e) => handleChange("priority", e.target.value)}
                        >
                          <option value="">Select priority</option>
                          <option value="CRITICAL">CRITICAL</option>
                          <option value="HIGH">HIGH</option>
                          <option value="MEDIUM">MEDIUM</option>
                          <option value="LOW">LOW</option>
                        </select>
                      </div>
 
                      <div className="col-12">
                        <label className="form-label">Description</label>
                        <textarea
                          className="form-control"
                          value={form.description}
                          onChange={(e) => handleChange("description", e.target.value)}
                          maxLength={500}
                          rows={4}
                        />
                      </div>
 
                      <div className="col-md-4">
                        <label className="form-label">Assignee</label>
                        <select
                          className="form-select"
                          value={form.assignee}
                          onChange={(e) => handleChange("assignee", e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {users.map((u) => (
                            <option key={u.userId} value={String(u.userId)}>
                              {u.name || u.email}
                            </option>
                          ))}
                        </select>
                      </div>
 
                      <div className="col-md-4">
                        <label className="form-label">Tags</label>
                        <input
                          className="form-control"
                          value={form.tags}
                          onChange={(e) => handleChange("tags", e.target.value)}
                          placeholder="Enter tags"
                        />
                      </div>
 
                      <div className="col-md-4">
                        <label className="form-label">Sprint</label>
                        <input
                          className="form-control"
                          value={form.sprint}
                          onChange={(e) => handleChange("sprint", e.target.value)}
                          placeholder="e.g., 1"
                        />
                      </div>
 
                      <div className="col-md-4">
                        <label className="form-label">Status</label>
                        <select className="form-select" value={form.status} onChange={(e) => handleChange("status", e.target.value)}>
                          <option value="">Select Status</option>
                          <option value="TODO">TO DO</option>
                          <option value="DEVELOPMENT">DEVELOPMENT</option>
                          <option value="TESTING">TESTING</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                      </div>
 
                      <div className="col-md-6">
                        <label className="form-label">Story Point</label>
                        <input
                          className="form-control"
                          value={form.storyPoint}
                          onChange={(e) => handleChange("storyPoint", e.target.value)}
                          type="number"
                          min="0"
                          placeholder="e.g., 3"
                        />
                      </div>
 
                      <div className="col-md-6 d-flex align-items-end justify-content-center">
                        <div className="w-100 text-center create-actions">
                          <button className="btn btn-create me-2 btn-warning" type="submit" disabled={!isValid || submitting}>
                            {submitting ? "Creating..." : "CREATE"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-reset btn btn-warning"
                            onClick={() => setForm({ summary: "", project: "", description: "", priority: "", type: "", assignee: "", tags: "", sprint: "", storyPoint: "", status: "" })}
                            disabled={submitting}
                          >
                            RESET
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}