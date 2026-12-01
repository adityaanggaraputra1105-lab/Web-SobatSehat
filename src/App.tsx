import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { UksDataProvider } from './contexts/UksDataContext';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/app/Dashboard';
import NewVisit from './pages/app/NewVisit';
import Visits from './pages/app/Visits';
import StaffManagement from './pages/app/StaffManagement';
import StudentManagement from './pages/app/StudentManagement';
import Reports from './pages/app/Reports';
import AppLayout from './components/AppLayout';
import MedicineInventoryPanel from './components/admin/MedicineInventoryPanel';
import { UserRole } from './types/uks';

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center gap-4 bg-[#F8FAFC]">
        <div className="w-10 h-10 border-4 border-brand-200 border-t-[#059669] rounded-full animate-spin" />
        <p className="font-bold text-[#0F172A] text-sm">Memuat Portal SanaSchola...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <UksDataProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route
                path="staff"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <StaffManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="students"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'petugas']}>
                    <StudentManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="new-visit"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'petugas']}>
                    <NewVisit />
                  </ProtectedRoute>
                }
              />
              <Route path="visits" element={<Visits />} />
              <Route
                path="medicines"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'petugas']}>
                    <MedicineInventoryPanel />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'petugas']}>
                    <Reports />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </UksDataProvider>
    </AuthProvider>
  );
}
