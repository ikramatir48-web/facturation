import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.jsx';
import AuthPage from './pages/AuthPage.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminCommandes from './pages/admin/AdminCommandes.jsx';
import AdminClients from './pages/admin/AdminClients.jsx';
import AdminProduits from './pages/admin/AdminProduits.jsx';
import AdminFactures from './pages/admin/AdminFactures.jsx';
import AdminDevis from './pages/admin/AdminDevis.jsx';
import ClientDashboard from './pages/client/ClientDashboard.jsx';
import ClientCommandes from './pages/client/ClientCommandes.jsx';
import ClientNouvelleCommande from './pages/client/ClientNouvelleCommande.jsx';
import ClientDocuments from './pages/client/ClientDocuments.jsx';
import AppLayout from './components/shared/AppLayout.jsx';

function ProtectedRoute({ children, requiredRole }) {
  const { user, profile, loading } = useAuth();
  if (loading)
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Chargement...</span>
      </div>
    );
  if (!user) return <Navigate to="/auth" replace />;
  if (requiredRole && !profile)
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Chargement...</span>
      </div>
    );
  if (requiredRole && profile?.role !== requiredRole) {
    return (
      <Navigate to={profile?.role === 'admin' ? '/admin' : '/client'} replace />
    );
  }
  return children;
}

export default function App() {
  const { user, profile, loading } = useAuth();
  if (loading)
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Chargement...</span>
      </div>
    );

  return (
    <Routes>
      <Route
        path="/auth"
        element={!user ? <AuthPage /> : <Navigate to="/" replace />}
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute requiredRole="admin">
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="commandes" element={<AdminCommandes />} />
        <Route path="clients" element={<AdminClients />} />
        <Route path="produits" element={<AdminProduits />} />
        <Route path="factures" element={<AdminFactures />} />
        <Route path="devis" element={<AdminDevis />} />
      </Route>

      <Route
        path="/client"
        element={
          <ProtectedRoute requiredRole="client">
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ClientDashboard />} />
        <Route path="commandes" element={<ClientCommandes />} />
        <Route path="nouvelle-commande" element={<ClientNouvelleCommande />} />
        <Route path="documents" element={<ClientDocuments />} />
      </Route>

      <Route
        path="/"
        element={
          !user ? (
            <Navigate to="/auth" replace />
          ) : profile?.role === 'admin' ? (
            <Navigate to="/admin" replace />
          ) : (
            <Navigate to="/client" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
