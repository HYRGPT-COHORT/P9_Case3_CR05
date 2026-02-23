import React from "react";
import { useAuth } from "../Context/AuthContext";
import { NavLink } from "react-router-dom";
 
export function OwnerHeader({ title = "Issue Tracking System", searchText, setSearchText }) {
  return (
    <div className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom bg-warning-subtle top-header">
      {typeof setSearchText === "function" ? (
        <div className="input-group" style={{ maxWidth: 520 }}>
          <input
            className="form-control"
            placeholder="Search issue by summary or description"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <span className="input-group-text"><i className="bi bi-search" /></span>
        </div>
      ) : (
        <div />
      )}
      <div className="fw-semibold">{title}</div>
    </div>
  );
}
 
export function OwnerSidebar({ user, projectsCount, issuesCreatedCount, onLogout }) {
  const initial = user?.name?.[0]?.toUpperCase() || "U";
  const { logout: ctxLogout } = useAuth();
  return (
    <div className="h-100 text-bg-dark p-3 app-sidebar" style={{ minWidth: 260 }}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div className="d-flex flex-column align-items-center text-center mb-3">
          <div className="mb-2" title={user?.name || ""}>
            {user?.profile ? (
              <img
                src={user.profile}
                alt={user?.name || 'avatar'}
                className="rounded-circle"
                style={{ width: 72, height: 72, objectFit: 'cover' }}
              />
            ) : (
              <div
                className="rounded-circle bg-secondary d-flex align-items-center justify-content-center"
                style={{ width: 72, height: 72, fontSize: 28 }}
              >
                {initial}
              </div>
            )}
          </div>
          <div className="fw-semibold">{user?.name || ""}</div>
          <div className="small text-white-50">{user?.email || ""}</div>
        </div>
 
        <div className="d-flex justify-content-around mb-3">
          <div className="text-center">
            <div className="fw-semibold">{projectsCount}</div>
            <div className="small text-white-50">Projects Created</div>
          </div>
          <div className="text-center">
            <div className="fw-semibold">{issuesCreatedCount}</div>
            <div className="small text-white-50">Issues Created</div>
          </div>
        </div>
 
        <nav className="nav nav-pills flex-column gap-1">
          <NavLink className="nav-link" to="/owner/dashboard">
            <i className="bi bi-house nav-icon" /> Project Dashboard
          </NavLink>
          <NavLink className="nav-link" to="/owner/create-project">
            <i className="bi bi-plus-square nav-icon" /> Create Project
          </NavLink>
          <NavLink className="nav-link" to="/owner/create-issue">
            <i className="bi bi-file-earmark-plus nav-icon" /> Create Issue
          </NavLink>
        </nav>
      </div>
 
      <div style={{ marginTop: 'auto' }}>
        <button
          className="btn btn-logout w-100 mt-3 d-flex align-items-center justify-content-center"
          onClick={() => {
            if (typeof onLogout === "function") return onLogout();
            if (typeof ctxLogout === "function") return ctxLogout();
          }}
        >
          <i className="bi bi-box-arrow-left me-2" /> Logout
        </button>
      </div>
    </div>
  );
}
 
export default { OwnerHeader, OwnerSidebar };
 
 