import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { TripWorkspace } from './pages/TripWorkspace.jsx';
import { Navbar } from './components/layout/Navbar.jsx';

const ACTIVE_TRIP_KEY = 'trip_planner_active_trip';

function AppContent() {
  const { user, loading } = useAuth();
  const [selectedTripId, setSelectedTripId] = useState(
    () => sessionStorage.getItem(ACTIVE_TRIP_KEY) || null
  );

  useEffect(() => {
    if (selectedTripId) {
      sessionStorage.setItem(ACTIVE_TRIP_KEY, selectedTripId);
    } else {
      sessionStorage.removeItem(ACTIVE_TRIP_KEY);
    }
  }, [selectedTripId]);

  useEffect(() => {
    if (!user) {
      setSelectedTripId(null);
    }
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-sm text-slate-400">
        Loading Collaborative Trip Map &amp; Debt Simplifier...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <SocketProvider>
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <Navbar onGoHome={() => setSelectedTripId(null)} />
        {selectedTripId ? (
          <TripWorkspace tripId={selectedTripId} onBack={() => setSelectedTripId(null)} />
        ) : (
          <DashboardPage onSelectTrip={(id) => setSelectedTripId(id)} />
        )}
      </div>
    </SocketProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
