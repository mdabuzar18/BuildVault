import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ArtifactRegistryPage } from './pages/ArtifactRegistryPage';
import { ArtifactDetailPage } from './pages/ArtifactDetailPage';
import { IntegrityVerificationPage } from './pages/IntegrityVerificationPage';
import { BuildsPage } from './pages/BuildsPage';
import { BuildDetailPage } from './pages/BuildDetailPage';
import { SecurityCenterPage } from './pages/SecurityCenterPage';
import { SbomExplorerPage } from './pages/SbomExplorerPage';
import { ReleasesPage } from './pages/ReleasesPage';
import { ReleasePoliciesPage } from './pages/ReleasePoliciesPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { StoragePage } from './pages/StoragePage';
import { SettingsPage } from './pages/SettingsPage';
import { api } from './services/api';
import { User } from './types';

// Protected Route Guard
const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const token = localStorage.getItem('bv_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    const user = api.getCurrentUser();
    setCurrentUser(user);
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Protected Application Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout currentUser={currentUser} />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="artifacts" element={<ArtifactRegistryPage />} />
          <Route path="artifacts/:id" element={<ArtifactDetailPage />} />
          <Route path="integrity" element={<IntegrityVerificationPage />} />
          <Route path="builds" element={<BuildsPage />} />
          <Route path="builds/:id" element={<BuildDetailPage />} />
          <Route path="security" element={<SecurityCenterPage />} />
          <Route path="sbom" element={<SbomExplorerPage />} />
          <Route path="releases" element={<ReleasesPage />} />
          <Route path="releases/policies" element={<ReleasePoliciesPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
          <Route path="storage" element={<StoragePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
