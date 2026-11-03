import { BrowserRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { CartProvider } from '../features/cart/CartProvider';
import { CartPage } from '../pages/CartPage';
import { ComingSoonPage } from '../pages/ComingSoonPage';
import { HomePage } from '../pages/HomePage';
import { MealDetailPage } from '../pages/MealDetailPage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      {/* CartProvider wraps everything that can show or change the cart (navbar, menu, cart page) */}
      <CartProvider>
        <ScrollToTop />
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="menu" element={<MenuPage />} />
            <Route path="menu/:slug" element={<MealDetailPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<ComingSoonPage title="Checkout" step="Step 5" />} />
            <Route path="login" element={<ComingSoonPage title="Log in" step="Step 6" />} />
            <Route
              path="orders"
              element={<ComingSoonPage title="Track your order" step="Step 7" />}
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </CartProvider>
    </BrowserRouter>
  );
}
