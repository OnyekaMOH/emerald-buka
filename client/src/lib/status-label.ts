/** "OUT_FOR_DELIVERY" becomes "Out for delivery". Used wherever an order status is shown to people. */
export function statusLabel(status: string): string {
  const text = status.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
