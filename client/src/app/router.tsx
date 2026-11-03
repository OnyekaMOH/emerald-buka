import { BrowserRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { CartProvider } from '../features/cart/CartProvider';
import { RequireAuth } from '../features/auth/RequireAuth';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ComingSoonPage } from '../pages/ComingSoonPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { MealDetailPage } from '../pages/MealDetailPage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OrderConfirmationPage } from '../pages/OrderConfirmationPage';
import { RegisterPage } from '../pages/RegisterPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      {/* CartProvider wraps everything that can show or change the cart (navbar, menu, cart, checkout) */}
      <CartProvider>
        <ScrollToTop />
        <Routes>
          <Route element={<AppLayout />}>
            {/* Public pages */}
            <Route index element={<HomePage />} />
            <Route path="menu" element={<MenuPage />} />
            <Route path="menu/:slug" element={<MealDetailPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />

            {/* Signed-in people only (customers and admins). Others are sent to /login. */}
            <Route element={<RequireAuth />}>
              <Route path="checkout" element={<CheckoutPage />} />
              <Route path="order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
              <Route
                path="orders"
                element={<ComingSoonPage title="Track your order" step="Step 7" />}
              />
            </Route>

            {/* Admins only. A signed-in customer sees "Access denied". */}
            <Route element={<RequireAuth role="ADMIN" />}>
              <Route
                path="admin/*"
                element={<ComingSoonPage title="Admin dashboard" step="Step 9" />}
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </CartProvider>
    </BrowserRouter>
  );
}
