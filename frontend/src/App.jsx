import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import CreateEvent from './pages/CreateEvent';
import ManageEvent from './pages/ManageEvent';
import PreviewPage from './pages/PreviewPage';
import PublicEvent from './pages/PublicEvent';
import Confirmation from './pages/Confirmation';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* public: no login needed */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/event/:slug" element={<PublicEvent />} />
          <Route path="/registration/:registrationId" element={<Confirmation />} />

          {/* organizer: login needed */}
          <Route element={<ProtectedRoute />}>
            <Route path="/events/:id/preview" element={<PreviewPage />} />
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/new" element={<CreateEvent />} />
              <Route path="/events/:id" element={<ManageEvent />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}