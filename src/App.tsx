import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './lib/AuthContext';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { CompetitionsList } from './pages/CompetitionsList';
import { CompetitionDetail } from './pages/CompetitionDetail';
import { CreateCompetition } from './pages/CreateCompetition';
import { Ranking } from './pages/Ranking';
import { Contribute } from './pages/Contribute';
import { Donate } from './pages/Donate';
import { Profile } from './pages/Profile';
import { AutoLogin } from './pages/AutoLogin';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auto-login" element={<AutoLogin />} />
            <Route path="/competitions" element={<CompetitionsList />} />
            <Route path="/competitions/create" element={<CreateCompetition />} />
            <Route path="/competitions/:id" element={<CompetitionDetail />} />
            <Route path="/ranking" element={<Ranking />} />
            <Route path="/contribute" element={<Contribute />} />
            <Route path="/donate" element={<Donate />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
