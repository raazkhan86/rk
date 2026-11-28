import { Navigate, Route, Routes } from "react-router-dom";
import { useStore } from "./lib/store";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";

function FullScreenSpinner() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f6f7f9]">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" />
    </div>
  );
}

export default function App() {
  const { user, loading } = useStore();

  if (loading) return <FullScreenSpinner />;

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={user ? "/app" : "/login"} replace />}
      />
      <Route
        path="/login"
        element={user ? <Navigate to="/app" replace /> : <Login />}
      />
      <Route
        path="/signup"
        element={user ? <Navigate to="/app" replace /> : <Signup />}
      />
      <Route
        path="/app/*"
        element={user ? <Dashboard /> : <Navigate to="/login" replace />}
      />
      <Route
        path="*"
        element={<Navigate to={user ? "/app" : "/login"} replace />}
      />
    </Routes>
  );
}
