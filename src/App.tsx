import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/i18n';
import { StoreProvider } from '@/context/store';
import { DialogProvider } from '@/context/dialog';
import Layout from '@/components/Layout';
import HomePage from '@/pages/HomePage';
import GradePage from '@/pages/GradePage';
import SearchPage from '@/pages/SearchPage';
import BookmarksPage from '@/pages/BookmarksPage';
import PacksPage from '@/pages/PacksPage';

export default function App() {
  return (
    <I18nProvider>
      <DialogProvider>
      <StoreProvider>
        <HashRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/grade/:grade" element={<GradePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/bookmarks" element={<BookmarksPage />} />
              <Route path="/packs" element={<PacksPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </HashRouter>
      </StoreProvider>
      </DialogProvider>
    </I18nProvider>
  );
}
