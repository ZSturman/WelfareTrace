import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Shell from './ui/Shell';
import HomePage from './ui/pages/HomePage';
import ImportPage from './ui/pages/ImportPage';
import EthogramsPage from './ui/pages/EthogramsPage';
import EthogramEditorPage from './ui/pages/EthogramEditorPage';
import SessionPage from './ui/pages/SessionPage';
import AnnotatePage from './ui/pages/AnnotatePage';
import ReportPage from './ui/pages/ReportPage';
import AboutPage from './ui/pages/AboutPage';
import SettingsPage from './ui/pages/SettingsPage';
import WelcomePage, { hasSeenFirstRun } from './ui/pages/WelcomePage';

function HomeOrWelcome() {
  const loc = useLocation();
  // First-time visitors land on the walkthrough; the walkthrough sets the
  // localStorage flag (or the user can dismiss it manually) and from then
  // on `/` shows the Projects home page.
  if (loc.pathname === '/' && !hasSeenFirstRun()) {
    return <Navigate to="/welcome" replace />;
  }
  return <HomePage />;
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<HomeOrWelcome />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="/ethograms" element={<EthogramsPage />} />
        <Route path="/ethograms/:id" element={<EthogramEditorPage />} />
        <Route path="/session/:id" element={<SessionPage />} />
        <Route path="/session/:id/annotate" element={<AnnotatePage />} />
        <Route path="/session/:id/report" element={<ReportPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
