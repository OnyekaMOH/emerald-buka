-- Each extra on an order line now has a quantity. Existing rows become 1, so old totals do not change.
ALTER TABLE "OrderItemAddOn" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;
