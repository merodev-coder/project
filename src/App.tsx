import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { DataProvider, useData } from './context/DataContext';
import { AegisSocketProvider } from './context/SocketContext';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import LogScanning from './pages/LogScanning';
import CodeAuditor from './pages/CodeAuditor';
import BackendLogs from './pages/BackendLogs';
import Chat from './pages/Chat';

function SessionLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050505] text-sm text-zinc-500">
      Restoring session…
    </div>
  );
}

function RequireAuth() {
  const { user, isInitializing } = useData();
  if (isInitializing) return <SessionLoading />;
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

function AuthRedirect() {
  const { user, isInitializing } = useData();
  if (isInitializing) return <SessionLoading />;
  if (user) {
    return <Navigate to="/" replace />;
  }
  return <Login onLogin={() => {}} />;
}

function NotFoundRedirect() {
  const { user, isInitializing } = useData();
  if (isInitializing) return <SessionLoading />;
  return <Navigate to={user ? '/' : '/login'} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthRedirect />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="logs" element={<LogScanning />} />
          <Route path="audit" element={<CodeAuditor />} />
          <Route path="chat" element={<Chat />} />
          <Route path="fetch-logs" element={<BackendLogs />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundRedirect />} />
    </Routes>
  );
}

function App() {
  return (
    <DataProvider>
      <AegisSocketProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AegisSocketProvider>
    </DataProvider>
  );
}

export default App;
