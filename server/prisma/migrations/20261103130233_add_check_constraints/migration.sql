ALTER TABLE "Meal"      ADD CONSTRAINT meal_price_nonneg     CHECK ("price" >= 0);
ALTER TABLE "AddOn"     ADD CONSTRAINT addon_price_nonneg    CHECK ("price" >= 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT item_qty_positive     CHECK ("quantity" BETWEEN 1 AND 50);
ALTER TABLE "Order"     ADD CONSTRAINT order_total_matches   CHECK ("total" = "subtotal" + "deliveryFee");
ALTER TABLE "Order"     ADD CONSTRAINT order_delivery_fields CHECK (
  ("fulfillment" = 'PICKUP'   AND "deliveryFee" = 0) OR
  ("fulfillment" = 'DELIVERY' AND "deliveryFee" = 2000 AND "deliveryAddress" IS NOT NULL)
);
