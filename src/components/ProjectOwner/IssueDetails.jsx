import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import IssueService from "../Services/IssueService";
import ProjectService from "../Services/ProjectService";
import { getAllUsers } from "../Services/UserService";
import { useAuth } from "../Context/AuthContext";
import { OwnerHeader, OwnerSidebar } from "../Common/NavBar";
 
function formatError(err) {
  if (!err) return "";
  const data = err?.response?.data;
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map((it) => (typeof it === 'string' ? it : JSON.stringify(it))).join('; ');
  if (data && typeof data === 'object') {
    if (typeof data.message === 'string') return data.message;
    try { return JSON.stringify(data); } catch (_) {}
  }
  return err?.message || String(err);
}
 
function Tags({ tags }) {
  if (!tags) return null;
  const list = Array.isArray(tags) ? tags : String(tags).split(/[,;#]+/).map((t) => t.trim()).filter(Boolean);
  return (
    <div className="d-flex gap-2">
      {list.map((t, idx) => (
        <span key={idx} className="badge bg-success text-white">{t}</span>
      ))}
    </div>
  );
}
 
export default function IssueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
 
  // Extract for stable dependencies
  const userId = user?.userId ?? user?.id;
 
  const [issue, setIssue] = useState(null);
  const [usersById, setUsersById] = useState({});
  // projectName state is set but used implicitly for display
  const [, setProjectName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // helper to format error responses for UI (top-level `formatError` used)
  const [projectsCount, setProjectsCount] = useState(0);
  const [issuesCount, setIssuesCount] = useState(0);
 
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const [issRes, usersRes] = await Promise.all([
          IssueService.getIssueById(id),
          getAllUsers()
        ]);
        if (!alive) return;
        const iss = issRes.data || null;
        setIssue(iss);
 
        const users = usersRes.data || [];
        const map = {};
        for (const u of users) map[String(u.userId)] = u;
        setUsersById(map);
 
        // try to resolve project name
        if (iss?.project) {
          try {
            await ProjectService.getIssuesByProjectId(iss.project);
            // the above returns issues; try fetching owner's projects instead
          } catch {
            // fallback: fetch owner's projects
            try {
              const ppRes = await ProjectService.getProjectsByOwnerId(userId);
              const found = (ppRes.data || []).find((p) => String(p.id) === String(iss.project));
              if (found) setProjectName(found.projectName || found.name || "");
            } catch {
              // ignore
            }
          }
        }
        // fetch owner projects/issues counts
        try {
          const ownerId = userId != null ? Number(userId) : NaN;
          if (Number.isFinite(ownerId)) {
            const [ppRes, ownerIssuesRes] = await Promise.all([
              ProjectService.getProjectsByOwnerId(ownerId),
              IssueService.getIssuesByOwnerId(ownerId)
            ]);
            const extractArray = (resp) => {
              const d = resp?.data;
              if (!d) return [];
              if (Array.isArray(d)) return d;
              if (Array.isArray(d.content)) return d.content;
              if (Array.isArray(d.projects)) return d.projects;
              return [];
            };
            setProjectsCount(extractArray(ppRes).length || 0);
            setIssuesCount(extractArray(ownerIssuesRes).length || 0);
          }
        } catch {}
      } catch (e) {
        if (!alive) return;
        console.error('Failed to load project owner issue:', e, e?.response?.data);
        setError(formatError(e) || e?.message || "Failed to load issue");
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    }
    load();
    return () => (alive = false);
  }, [id, userId]);
 
  const assigneeName = issue?.assignee != null ? usersById[String(issue.assignee)]?.name : "Unassigned";
  const assigneeUser = issue?.assignee != null ? usersById[String(issue.assignee)] : null;
 
  // Build an avatar URL: only use explicit images provided by backend.
  // Removed external generated avatar services (RoboHash, Multiavatar, UI-Avatars)
  // to avoid cartoon/robot icons. Fall back to initials display in UI.
  const getAvatarUrl = (u) => {
    if (!u) return null;
    return u.avatarUrl || u.profileImageUrl || null;
  };
 
  return (
    <div className="vh-100 d-flex">
      <OwnerSidebar user={user} projectsCount={projectsCount} issuesCreatedCount={issuesCount} />
 
      <div className="flex-grow-1 d-flex flex-column">
        <OwnerHeader title="Issue Details" />
 
        <div className="flex-grow-1 p-3 bg-light overflow-auto">
          {loading ? (
            <div className="alert alert-info">Loading...</div>
          ) : error ? (
            <div className="alert alert-danger">{String(error)}</div>
          ) : !issue ? (
            <div className="alert alert-warning">Issue not found</div>
          ) : (
            <div className="container-fluid">
              <div className="row">
                <div className="col-12">
                  <div className="py-2 issue-detail-title">{issue.summary}</div>
                </div>
              </div>
 
              <div className="row mt-3">
                <div className="col-9">
                  <div className="card p-3 mb-3">
                    <div className="fw-semibold mb-2">Description :</div>
                    <div className="mb-3 small text-muted">{issue.description}</div>
 
                    <hr />
                    <div className="row">
                      <div className="col-6">
                        <div className="small text-muted">Type:</div>
                        <div className="fw-semibold">{issue.type || "-"}</div>
                      </div>
                      <div className="col-6 text-end">
                        <div className="small text-muted">Sprint:</div>
                        <div className="fw-semibold">{issue.sprint || "-"}</div>
                      </div>
                    </div>
 
                    <div className="row mt-2">
                      <div className="col-6">
                        <div className="small text-muted">Tags:</div>
                        <Tags tags={issue.tags} />
                      </div>
                      <div className="col-6 text-end">
                        <div className="small text-muted">Story Points:</div>
                        <div className="fw-semibold">{issue.storyPoint ?? "-"}</div>
                      </div>
                    </div>
                  </div>
                </div>
 
                <div className="col-3">
                  <div className="card p-3 detail-right-card">
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <div className="small text-muted">Status:</div>
                      <div className="fw-semibold text-success">{issue.status || "-"}</div>
                    </div>
 
                    <div className="small text-muted">Assignee:</div>
                    <div className="d-flex align-items-center mb-2">
                      {(() => {
                        const avatarUrl = getAvatarUrl(assigneeUser);
                        if (avatarUrl) {
                          return (
                            <img
                              src={avatarUrl}
                              alt={assigneeName}
                              className="rounded-circle me-2"
                              style={{ width: 48, height: 48, objectFit: 'cover' }}
                              onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }}
                            />
                          );
                        }
                        return (
                          <div className="rounded-circle bg-secondary d-flex align-items-center justify-content-center me-2" style={{ width: 48, height: 48, fontSize: 18 }}>
                            {(assigneeName || "U")[0]?.toUpperCase() || "U"}
                          </div>
                        );
                      })()}
                      <div className="fw-semibold">{assigneeName}</div>
                    </div>
 
                    <div className="small text-muted">Created On:</div>
                    <div className="mb-1">{issue.createdOn || "-"}</div>
 
                    <div className="small text-muted">Last Updated:</div>
                    <div className="mb-3">{issue.lastUpdated || issue.updatedOn || "-"}</div>
 
                    <button className="btn btn-sm btn-outline-primary w-100" onClick={() => navigate(`/owner/issue/${id}/edit`)}>
                      Edit Issue
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}