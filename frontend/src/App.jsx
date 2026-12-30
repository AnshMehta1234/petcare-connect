import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';

import Layout from './components/Layout/Layout';
import LoginPage from './pages/Login/LoginPage';
import RegisterPage from './pages/Login/RegisterPage';
import Dashboard from './pages/Dashboard/Dashboard';
import PetsPage from './pages/Pets/PetsPage';
import BookPage from './pages/Book/BookPage';
import AppointmentsPage from './pages/Appointments/AppointmentsPage';
import PaymentsPage from './pages/Payments/PaymentsPage';
import MessagesPage from './pages/Messages/MessagesPage';
import TrackingPage from './pages/Tracking/TrackingPage';
import MedicalRecordsPage from './pages/MedicalRecords/MedicalRecordsPage';
import LocationSharePage from './pages/Location/LocationSharePage';
import UsersPage from './pages/Admin/UsersPage';
import VerifyVetsPage from './pages/Admin/VerifyVetsPage';
import ProfilePage from './pages/Profile/ProfilePage';

import './index.css';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Protected Routes */}
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="pets" element={<PetsPage />} />
            <Route path="book" element={<BookPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="track" element={<TrackingPage />} />
            <Route path="medical-records" element={<MedicalRecordsPage />} />
            <Route path="location" element={<LocationSharePage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="verify-vets" element={<VerifyVetsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
