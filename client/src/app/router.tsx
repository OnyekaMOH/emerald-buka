import { BrowserRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { ComingSoonPage } from '../pages/ComingSoonPage';
import { HomePage } from '../pages/HomePage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route
            path="menu/:slug"
            element={<ComingSoonPage title="Meal details" step="Step 3" />}
          />
          <Route path="cart" element={<ComingSoonPage title="Your cart" step="Step 4" />} />
          <Route path="login" element={<ComingSoonPage title="Log in" step="Step 6" />} />
          <Route
            path="orders"
            element={<ComingSoonPage title="Track your order" step="Step 7" />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
