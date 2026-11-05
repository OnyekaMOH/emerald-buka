import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { RequireAuth } from '../features/auth/RequireAuth';
import { CartProvider } from '../features/cart/CartProvider';
import { AccountPage } from '../pages/AccountPage';
import { AdminOrdersPage } from '../pages/AdminOrdersPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ComingSoonPage } from '../pages/ComingSoonPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { MealDetailPage } from '../pages/MealDetailPage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OrderConfirmationPage } from '../pages/OrderConfirmationPage';
import { OrdersPage } from '../pages/OrdersPage';
import { OrderTrackingPage } from '../pages/OrderTrackingPage';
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
              <Route path="account" element={<AccountPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="orders/:orderNumber" element={<OrderTrackingPage />} />
            </Route>

            {/* Admins only. A signed-in customer sees "Access denied". */}
            <Route element={<RequireAuth role="ADMIN" />}>
              <Route path="admin" element={<Navigate to="/admin/orders" replace />} />
              <Route path="admin/orders" element={<AdminOrdersPage />} />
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
