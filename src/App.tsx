import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/i18n';
import { StoreProvider } from '@/context/store';
import { TopicsProvider } from '@/context/topics';
import { BooksProvider } from '@/context/books';
import { DialogProvider } from '@/context/dialog';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import AuthScreen from '@/components/auth/AuthScreen';
import SecurityGuard from '@/components/auth/SecurityGuard';
import UpdateWatcher from '@/components/UpdateWatcher';
import AdminPage from '@/pages/AdminPage';
import Layout from '@/components/Layout';
import HomePage from '@/pages/HomePage';
import GradePage from '@/pages/GradePage';
import SearchPage from '@/pages/SearchPage';
import BookmarksPage from '@/pages/BookmarksPage';
import PacksPage from '@/pages/PacksPage';
import BooksPage from '@/pages/BooksPage';
import ProfilePage from '@/pages/ProfilePage';
import SubscriptionPage from '@/pages/SubscriptionPage';

/** Only approved, signed-in users reach the platform. */
function Gate({ children }: { children: React.ReactNode }) {
  const { ready, user } = useAuth();
  if (!ready) return <div className="grid min-h-screen place-items-center bg-[#0B0907]" aria-busy="true" />;
  return user ? <>{children}</> : <AuthScreen />;
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
      <DialogProvider>
      <SecurityGuard />
      <UpdateWatcher />
      <Gate>
      <TopicsProvider>
      <BooksProvider>
      <StoreProvider>
        <HashRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/grade/:grade" element={<GradePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/bookmarks" element={<BookmarksPage />} />
              <Route path="/packs" element={<PacksPage />} />
              <Route path="/books" element={<BooksPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/subscription" element={<SubscriptionPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </HashRouter>
      </StoreProvider>
      </BooksProvider>
      </TopicsProvider>
      </Gate>
      </DialogProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
