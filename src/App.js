import React from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import Background from "./components/Background.js";
import { AuthProvider, useAuth } from "./context/auth.js";
import { ToastProvider } from "./context/toast.js";
import Login from "./pages/Login.js";
import Register from "./pages/Register.js";
import ForgotPassword from "./pages/ForgotPassword.js";
import ResetPassword from "./pages/ResetPassword.js";
import Home from "./pages/Home.js";
import Profile from "./pages/Profile.js";
import PublicPoll from "./pages/PublicPoll.js";
import NotFound from "./pages/NotFound.js";
import "./styles/theme.css";
import "./styles/auth.css";
import "./styles/app.css";

function Splash() {
  return (
    <div className="splash" role="status" aria-label="Loading">
      <span className="spinner spinner-lg" />
    </div>
  );
}

function RequireAuth({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <Splash />;
  if (status !== "authenticated") return <Navigate to="/" replace state={{ from: location.pathname }} />;
  return children;
}

function PollRoute() {
  const { status } = useAuth();
  const { pollId } = useParams();
  if (status === "loading") return <Splash />;
  return status === "authenticated" ? <Home key="home" /> : <PublicPoll key={pollId} />;
}

function GuestOnly({ children }) {
  const { status } = useAuth();
  return status === "loading" ? <Splash /> : children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Background />
          <Routes>
            <Route path="/" element={<GuestOnly><Login /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/home" element={<RequireAuth><Home key="home" /></RequireAuth>} />
            <Route path="/poll/:pollId" element={<PollRoute />} />
            <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/user-menu" element={<Navigate to="/profile" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
