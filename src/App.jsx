import React from "react";
import './App.css';
import { Navigate, Route, Routes, useLocation} from "react-router-dom";
 
import LoginForm from "./components/Common/LoginForm";
import SignUpForm from "./components/Common/SignUpForm";
 
import OwnerDashboard from "./components/ProjectOwner/OwnerDashboard";
import CreateProject from "./components/ProjectOwner/CreateProject";
import CreateIssue from "./components/ProjectOwner/CreateIssue";
import EditIssue from "./components/ProjectOwner/EditIssue";
import IssueDetail from "./components/ProjectOwner/IssueDetails";
import AssigneeDashboard from "./components/Assignee/AssigneeDashboard";
import AssigneeIssueDetail from "./components/Assignee/IssueDetails";
 
import { useAuth } from "./components/Context/AuthContext";
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './components/Context/AuthContext';
function RequireAuth({ children, allowRoles }) {
  const { user } = useAuth();
  const location = useLocation();
 
  if (!user?.userId) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
 
  const role = String(user?.role || "").toUpperCase();
  if (Array.isArray(allowRoles) && allowRoles.length && !allowRoles.includes(role)) {
    return <Navigate to={role === "OWNER" ? "/owner/dashboard" : "/assignee/dashboard"} replace />;
  }
  return children;
}
 
 
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
 
      <Route path="/login" element={<LoginForm />} />
      <Route path="/signup" element={<SignUpForm />} />
 
      <Route
        path="/owner/dashboard"
        element={
          <RequireAuth allowRoles={["OWNER"]}>
            <OwnerDashboard />
          </RequireAuth>
        }
      />
      <Route
        path="/owner/create-project"
        element={
          <RequireAuth allowRoles={["OWNER"]}>
            <CreateProject />
          </RequireAuth>
        }
      />
      <Route
        path="/owner/create-issue"
        element={
          <RequireAuth allowRoles={["OWNER"]}>
            <CreateIssue />
          </RequireAuth>
        }
      />
      <Route
        path="/owner/issue/:id/edit"
        element={
          <RequireAuth allowRoles={["OWNER"]}>
            <EditIssue />
          </RequireAuth>
        }
      />
      <Route
        path="/owner/issue/:id"
        element={
          <RequireAuth allowRoles={["OWNER"]}>
            <IssueDetail />
          </RequireAuth>
        }
      />
 
      <Route
        path="/assignee/dashboard"
        element={
          <RequireAuth allowRoles={["ASSIGNEE"]}>
            <AssigneeDashboard />
          </RequireAuth>
        }
      />
      <Route
        path="/assignee/issue/:id"
        element={
          <RequireAuth allowRoles={["ASSIGNEE"]}>
            <AssigneeIssueDetail />
          </RequireAuth>
        }
      />
 
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
     </AuthProvider>
    </BrowserRouter>
  );
}
 