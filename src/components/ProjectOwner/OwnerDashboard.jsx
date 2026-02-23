import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import ProjectService from "../Services/ProjectService";
import IssueService from "../Services/IssueService";
import { getAllUsers } from "../Services/UserService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader, OwnerSidebar } from "../Common/NavBar";
import "../../Style/AssigneeDashboard.css";
function getErrMsg(err) {
  const d = err?.response?.data;
  if (!d) return "Request failed";
  if (typeof d === "string") return d;
  if (typeof d?.message === "string") return d.message;
  return "Request failed";
}
 
function isRegexMatch(hay, pattern) {
  if (!pattern) return true;
  const text = String(hay || "");
  try {
    const re = new RegExp(pattern, "i");
    return re.test(text);
  } catch {
    return text.toLowerCase().includes(String(pattern).toLowerCase());
  }
}
 
// backend: OPEN, IN_PROGRESS, BLOCKED, DONE
function mapStatusToColumn(status) {
  const s = String(status || "").toUpperCase();
  // normalize a variety of backend status values to board columns
  if (s === "OPEN" || s === "TO_DO" || s === "TODO") return "TODO";
  if (s === "IN_PROGRESS" || s === "DEVELOPMENT" || s === "DEV") return "DEV";
  if (s === "BLOCKED" || s === "TESTING" || s === "TEST") return "TEST";
  if (s === "DONE" || s === "COMPLETED") return "DONE";
  return "TODO";
}
 
function priorityBadge(priority) {
  const p = String(priority || "").toUpperCase();
  if (p === "CRITICAL") return "bg-danger";
  if (p === "HIGH") return "bg-warning text-dark";
  if (p === "MEDIUM") return "bg-primary";
  if (p === "LOW") return "bg-success";
  return "bg-secondary";
}
 
// Header and Sidebar are provided by Common/OwnerLayout
 
function IssueCard({ issue, assigneeName, onClick }) {
  return (
    <div className="card shadow-sm mb-2" style={{ cursor: onClick ? "pointer" : "default" }} onClick={onClick} role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={e => { if (onClick && (e.key === 'Enter' || e.key === ' ')) onClick(); }}>
      <div className="card-body p-2">
        <div className="d-flex justify-content-between align-items-start">
          <div className="small text-muted">Id {issue.id}</div>
          <span className={`badge ${priorityBadge(issue.priority)}`}>
            {String(issue.priority || "").toUpperCase()}
          </span>
        </div>
 
        <div className="fw-semibold mt-1">{issue.summary}</div>
 
        {issue.description ? (
          <div
            className="small text-muted mt-1"
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden"
            }}
          >
            {issue.description}
          </div>
        ) : null}
 
        <div className="d-flex justify-content-between align-items-center mt-2">
          <div className="d-flex align-items-center gap-2">
            {issue?.assigneeProfile ? (
              <img src={issue.assigneeProfile} alt={assigneeName || 'avatar'} className="rounded-circle" style={{ width: 22, height: 22, objectFit: 'cover' }} />
            ) : (
              <div className="rounded-circle bg-secondary" style={{ width: 22, height: 22 }} />
            )}
            <div className="small">{assigneeName || "Unassigned"}</div>
          </div>
          <div className="small text-muted">{issue.createdOn || ""}</div>
        </div>
      </div>
    </div>
  );
}
 
export default function OwnerDashboard() {
  const [logoutMsg, setLogoutMsg] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { user: currentUser, logout: onLogout } = useAuth();
 
  // Extract for stable dependencies
  const currentUserId = currentUser?.userId ?? currentUser?.id;
  const refreshState = location.state?.refresh;
  const createdProjectFromState = location.state?.createdProject;
  const projectsListFromState = location.state?.projectsList;
 
  // Enhanced logout handler: clears user and redirects to login
  const handleLogout = () => {
    if (onLogout) onLogout();
    setLogoutMsg("Logout successfully");
    setTimeout(() => {
      navigate("/login");
    }, 1200);
  };
 
  const [searchText, setSearchText] = useState("");
  const [priority, setPriority] = useState("ALL");
  const [assignee, setAssignee] = useState("ALL");
 
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
 
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
 
  const [issuesByProject, setIssuesByProject] = useState([]);
  const [issuesCreated, setIssuesCreated] = useState([]);
 
  const [usersById, setUsersById] = useState({});
 
  useEffect(() => {
    let alive = true;
 
    async function loadInitial() {
      setLoading(true);
      setError("");
 
      try {
        const ownerId = currentUserId != null ? Number(currentUserId) : NaN;
        console.debug("OwnerDashboard: resolved ownerId", { currentUserId, ownerId });
 
        if (!Number.isFinite(ownerId)) {
          // nothing to load yet
          setProjects([]);
          setIssuesByProject([]);
          setIssuesCreated([]);
          setUsersById({});
          setSelectedProjectId("");
          setLoading(false);
          return;
        }
 
        const [pRes, uRes, ownerIssuesRes] = await Promise.all([
          ProjectService.getProjectsByOwnerId(ownerId),
          getAllUsers(),
          IssueService.getIssuesByOwnerId(ownerId)
        ]);
 
        if (!alive) return;
 
        const p = pRes.data || [];
        console.debug("OwnerDashboard: projects loaded", p.length, p.slice(0,3));
        setProjects(p);
 
        const users = uRes.data || [];
        const map = {};
        for (const u of users) map[String(u.userId)] = u;
        setUsersById(map);
 
        setIssuesCreated(ownerIssuesRes.data || []);
        console.debug("OwnerDashboard: issuesCreated loaded", (ownerIssuesRes.data || []).length);
 
        const firstProjectId = p?.[0]?.id != null ? String(p[0].id) : "";
        setSelectedProjectId(firstProjectId);
 
        if (firstProjectId) {
          const issues = await fetchIssuesForProject(firstProjectId);
          if (!alive) return;
          setIssuesByProject(issues || []);
        } else {
          setIssuesByProject([]);
        }
      } catch (e) {
        if (!alive) return;
        setError(getErrMsg(e));
        setProjects([]);
        setIssuesByProject([]);
        setIssuesCreated([]);
        setUsersById({});
        setSelectedProjectId("");
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    }
 
    loadInitial();
    return () => {
      alive = false;
    };
  }, [currentUserId, refreshState, fetchIssuesForProject]);
 
  // If we arrived with a newly created project in location state, merge it immediately
  useEffect(() => {
    if (!createdProjectFromState) return;
    setProjects((prev) => {
      try {
        // avoid duplicates
        const exists = prev.some((p) => String(p.id) === String(createdProjectFromState.id));
        if (exists) return prev;
        return [createdProjectFromState, ...prev];
      } catch {
        return prev;
      }
    });
    // select the new project
    try {
      setSelectedProjectId(String(createdProjectFromState.id));
      (async () => {
        const issues = await fetchIssuesForProject(createdProjectFromState.id);
        setIssuesByProject(issues || []);
      })();
    } catch (e) {
      // ignore
    }
    // clear the created project from history state to avoid re-applying on future navigations
    try {
      if (window.history && window.history.replaceState) {
        const st = Object.assign({}, location.state);
        delete st.createdProject;
        window.history.replaceState(st, document.title);
      }
    } catch (_) {}
  }, [createdProjectFromState, fetchIssuesForProject, location]);
 
  // If navigation provided a full projects list, replace local projects and select first
  useEffect(() => {
    if (!projectsListFromState || !Array.isArray(projectsListFromState)) return;
    setProjects(projectsListFromState);
    const first = projectsListFromState[0];
    if (first && first.id != null) {
      setSelectedProjectId(String(first.id));
      (async () => {
        const issues = await fetchIssuesForProject(first.id);
        setIssuesByProject(issues || []);
      })();
    }
    // clear projectsList from history state
    try {
      if (window.history && window.history.replaceState) {
        const st = Object.assign({}, location.state);
        delete st.projectsList;
        window.history.replaceState(st, document.title);
      }
    } catch (_) {}
  }, [projectsListFromState, fetchIssuesForProject, location]);
 
  useEffect(() => {
    let alive = true;
 
    async function loadProjectIssues() {
      if (!selectedProjectId) return;
      try {
        const issues = await fetchIssuesForProject(selectedProjectId);
        if (!alive) return;
        setIssuesByProject(issues || []);
      } catch {
        if (!alive) return;
        setIssuesByProject([]);
      }
    }
 
    loadProjectIssues();
    return () => {
      alive = false;
    };
  }, [selectedProjectId, fetchIssuesForProject]);
 
  const selectedProject = useMemo(
    () => projects.find((p) => String(p.id) === String(selectedProjectId)),
    [projects, selectedProjectId]
  );
 
  const assigneeOptions = useMemo(() => {
    const ids = new Set();
    for (const i of issuesByProject || []) if (i.assignee != null) ids.add(String(i.assignee));
    return ["ALL", ...Array.from(ids)];
  }, [issuesByProject]);
 
  const filteredIssues = useMemo(() => {
    return (issuesByProject || []).filter((i) => {
      const matchSearch =
        isRegexMatch(i.summary, searchText) || isRegexMatch(i.description, searchText);
 
      const matchPriority =
        priority === "ALL"
          ? true
          : String(i.priority || "").toUpperCase() === String(priority).toUpperCase();
 
      const matchAssignee =
        assignee === "ALL" ? true : String(i.assignee) === String(assignee);
 
      return matchSearch && matchPriority && matchAssignee;
    });
  }, [issuesByProject, searchText, priority, assignee]);
 
  const columns = useMemo(() => {
    const out = { TODO: [], DEV: [], TEST: [], DONE: [] };
    for (const i of filteredIssues) out[mapStatusToColumn(i.status)].push(i);
    return out;
  }, [filteredIssues]);
 
  const noProjects = !loading && (projects?.length || 0) === 0;
 
  return (
    <div className="vh-100 d-flex">
      {logoutMsg && (
        <div style={{position: "fixed", top: 20, left: 0, right: 0, zIndex: 9999, display: "flex", justifyContent: "center"}}>
          <div className="alert alert-success" style={{maxWidth: 400, width: "100%", textAlign: "center"}}>
            {logoutMsg}
          </div>
        </div>
      )}
      <OwnerSidebar
        user={currentUser}
        projectsCount={projects?.length || 0}
        issuesCreatedCount={issuesCreated?.length || 0}
        onLogout={handleLogout}
      />
 
      <div className="flex-grow-1 d-flex flex-column">
        <OwnerHeader searchText={searchText} setSearchText={setSearchText} />
 
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          {loading ? <div className="alert alert-info">Loading...</div> : null}
          {error ? <div className="alert alert-danger">{error}</div> : null}
 
          {noProjects ? (
            <div
              className="d-flex flex-column align-items-center justify-content-center"
              style={{ minHeight: 360 }}
            >
              <div className="text-danger fw-semibold mb-2">No Projects Available !</div>
              <button className="btn btn-warning" onClick={() => navigate("/owner/create-project")}>
                Create Project
              </button>
            </div>
          ) : (
            <>
              <div className="card mb-3">
                <div className="card-body">
                  <div className="fw-semibold mb-2">PROJECT DASHBOARD</div>
 
                  <div className="row g-3 align-items-end">
                    <div className="col-12 col-lg-4">
                      <label className="form-label">Project Name</label>
                      <select
                        className="form-select"
                        value={selectedProjectId}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.projectName}
                          </option>
                        ))}
                      </select>
                    </div>
 
                    <div className="col-12 col-lg-4">
                      <label className="form-label">Project Owner Name</label>
                      <div className="form-control bg-body-secondary">
                        {usersById?.[String(selectedProject?.projectOwner)]?.name ||
                          currentUser?.name ||
                          ""}
                      </div>
                    </div>
 
                    <div className="col-6 col-lg-2">
                      <label className="form-label">Start Date</label>
                      <div className="form-control bg-body-secondary">
                        {selectedProject?.startDate || ""}
                      </div>
                    </div>
 
                    <div className="col-6 col-lg-2">
                      <label className="form-label">End Date</label>
                      <div className="form-control bg-body-secondary">
                        {selectedProject?.endDate || ""}
                      </div>
                    </div>
                  </div>
 
                  <hr />
 
                  <div className="row g-3">
                    <div className="col-12 col-md-6 col-lg-4">
                      <label className="form-label">Filter by Assignee</label>
                      <select
                        className="form-select"
                        value={assignee}
                        onChange={(e) => setAssignee(e.target.value)}
                      >
                        {assigneeOptions.map((id) => (
                          <option key={id} value={id}>
                            {id === "ALL"
                              ? "All"
                              : usersById?.[String(id)]?.name || `User ${id}`}
                          </option>
                        ))}
                      </select>
                    </div>
 
                    <div className="col-12 col-md-6 col-lg-4">
                      <label className="form-label">Filter by Priority</label>
                      <select
                        className="form-select"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                      >
                        <option value="ALL">All</option>
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
 
              <div className="row g-3">
                <div className="col-12 col-md-6 col-xl-3">
                  <div className="its-column-header its-col-0 mb-2 d-flex align-items-center justify-content-between">
                    <div className="its-column-label"><i className="bi bi-list me-2"/>TO DO</div>
                    <div className="its-column-count"><span className="badge bg-danger">{columns.TODO.length}</span></div>
                  </div>
                  {columns.TODO.map((i) => (
                    <IssueCard
                      key={i.id}
                      issue={{ ...i, assigneeProfile: usersById?.[String(i.assignee)]?.profile }}
                      assigneeName={
                        i.assignee != null ? usersById?.[String(i.assignee)]?.name : ""
                      }
                      onClick={() => navigate(`/owner/issue/${i.id}`)}
                    />
                  ))}
                </div>
 
                <div className="col-12 col-md-6 col-xl-3">
                  <div className="its-column-header its-col-1 mb-2 d-flex align-items-center justify-content-between">
                    <div className="its-column-label"><i className="bi bi-code-slash me-2"/>DEVELOPMENT</div>
                    <div className="its-column-count"><span className="badge bg-warning text-dark">{columns.DEV.length}</span></div>
                  </div>
                  {columns.DEV.map((i) => (
                    <IssueCard
                      key={i.id}
                      issue={{ ...i, assigneeProfile: usersById?.[String(i.assignee)]?.profile }}
                      assigneeName={
                        i.assignee != null ? usersById?.[String(i.assignee)]?.name : ""
                      }
                      onClick={() => navigate(`/owner/issue/${i.id}`)}
                    />
                  ))}
                </div>
 
                <div className="col-12 col-md-6 col-xl-3">
                  <div className="its-column-header its-col-2 mb-2 d-flex align-items-center justify-content-between">
                    <div className="its-column-label"><i className="bi bi-clipboard-check me-2"/>TESTING</div>
                    <div className="its-column-count"><span className="badge bg-info text-dark">{columns.TEST.length}</span></div>
                  </div>
                  {columns.TEST.map((i) => (
                    <IssueCard
                      key={i.id}
                      issue={{ ...i, assigneeProfile: usersById?.[String(i.assignee)]?.profile }}
                      assigneeName={
                        i.assignee != null ? usersById?.[String(i.assignee)]?.name : ""
                      }
                      onClick={() => navigate(`/owner/issue/${i.id}`)}
                    />
                  ))}
                </div>
 
                <div className="col-12 col-md-6 col-xl-3">
                  <div className="its-column-header its-col-3 mb-2 d-flex align-items-center justify-content-between">
                    <div className="its-column-label"><i className="bi bi-check2-square me-2"/>COMPLETED</div>
                    <div className="its-column-count"><span className="badge bg-success">{columns.DONE.length}</span></div>
                  </div>
                  {columns.DONE.map((i) => (
                    <IssueCard
                      key={i.id}
                      issue={{ ...i, assigneeProfile: usersById?.[String(i.assignee)]?.profile }}
                      assigneeName={
                        i.assignee != null ? usersById?.[String(i.assignee)]?.name : ""
                      }
                      onClick={() => navigate(`/owner/issue/${i.id}`)}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
 
        {/* <div className="border-top small text-center py-2 bg-white">
          Copyright © 2025 Deloitte Development LLC. All rights reserved.
        </div> */}
      </div>
    </div>
  );
}
 
// Try multiple endpoints for fetching issues for a project to tolerate backend variations.
async function fetchIssuesForProject(projectId) {
  try {
    // preferred: /api/projects/{id}/issues
    const res = await ProjectService.getIssuesByProjectId(projectId);
    return res.data || [];
  } catch (err) {
    // if 404 or endpoint not available, try IssueService fallback: /api/issues/project/{id}
    try {
      const res2 = await IssueService.getIssuesByProjectId(projectId);
      return res2.data || [];
    } catch (err2) {
      // return empty list on failure
      return [];
    }
  }
}