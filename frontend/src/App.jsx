import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { useAuth } from "./context/useAuth";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import PageSkeleton from "./components/PageSkeleton";

// Lazy-loaded page components for better performance
const Welcome = lazy(() => import("./pages/Welcome"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Kanban = lazy(() => import("./pages/Kanban"));
const Analytics = lazy(() => import("./pages/Analytics"));
const AiSuite = lazy(() => import("./pages/AiSuite"));
const Tags = lazy(() => import("./pages/Tags"));
const Settings = lazy(() => import("./pages/Settings"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));

const withSkeleton = (node, variant) => (
  <Suspense fallback={<PageSkeleton variant={variant} />}>{node}</Suspense>
);

const HomeGate = () => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return withSkeleton(<Welcome />, "welcome");
  }
  return <Layout />;
};

const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          {/* Public authentication & legal routes */}
          <Route path="/login" element={<PublicOnlyRoute>{withSkeleton(<Login />, "auth")}</PublicOnlyRoute>} />
          <Route path="/register" element={<PublicOnlyRoute>{withSkeleton(<Register />, "auth")}</PublicOnlyRoute>} />
          <Route path="/forgot-password" element={<PublicOnlyRoute>{withSkeleton(<ForgotPassword />, "auth")}</PublicOnlyRoute>} />
          <Route path="/reset-password" element={<PublicOnlyRoute>{withSkeleton(<ResetPassword />, "auth")}</PublicOnlyRoute>} />
          <Route path="/privacy" element={withSkeleton(<Privacy />, "auth")} />
          <Route path="/terms" element={withSkeleton(<Terms />, "auth")} />

          {/* Home: Welcome page before login, Dashboard inside Layout after login */}
          <Route element={<HomeGate />}>
            <Route path="/" element={withSkeleton(<Dashboard />, "dashboard")} />
          </Route>

          {/* Protected app routes requiring user login */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/kanban" element={withSkeleton(<Kanban />, "kanban")} />
            <Route path="/ai-suite" element={withSkeleton(<AiSuite />, "ai")} />
            <Route path="/analytics" element={withSkeleton(<Analytics />, "analytics")} />
            <Route path="/tags" element={withSkeleton(<Tags />, "tags")} />
            <Route path="/settings" element={withSkeleton(<Settings />, "settings")} />
          </Route>

          {/* Fallback route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
