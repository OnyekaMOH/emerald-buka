import { BrowserRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { ScrollToTop } from '../components/layout/ScrollToTop';
import { AdminLayout } from '../features/admin/AdminLayout';
import { RequireAuth } from '../features/auth/RequireAuth';
import { CartProvider } from '../features/cart/CartProvider';
import { AccountPage } from '../pages/AccountPage';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminMealFormPage } from '../pages/AdminMealFormPage';
import { AdminMenuPage } from '../pages/AdminMenuPage';
import { AdminOrdersPage } from '../pages/AdminOrdersPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { FinishSignInPage } from '../pages/FinishSignInPage';
import { HomePage } from '../pages/HomePage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { LoginPage } from '../pages/LoginPage';
import { MealDetailPage } from '../pages/MealDetailPage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OrderConfirmationPage } from '../pages/OrderConfirmationPage';
import { OrdersPage } from '../pages/OrdersPage';
import { OrderTrackingPage } from '../pages/OrderTrackingPage';
import { PaystackReturnPage } from '../pages/PaystackReturnPage';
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
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="finish-sign-in" element={<FinishSignInPage />} />

            {/* Signed-in people only (customers and admins). Others are sent to /login. */}
            <Route element={<RequireAuth />}>
              <Route path="checkout" element={<CheckoutPage />} />
              {/* Paystack sends the customer back here; the server then confirms the payment */}
              <Route path="checkout/paystack-return" element={<PaystackReturnPage />} />
              <Route path="order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="orders/:orderNumber" element={<OrderTrackingPage />} />
            </Route>

            {/* Admins only. A signed-in customer sees "Access denied". AdminLayout adds the Dashboard / Orders / Menu tabs. */}
            <Route element={<RequireAuth role="ADMIN" />}>
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="menu" element={<AdminMenuPage />} />
                <Route path="menu/new" element={<AdminMealFormPage />} />
                <Route path="menu/:mealId/edit" element={<AdminMealFormPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </CartProvider>
    </BrowserRouter>
  );
}
