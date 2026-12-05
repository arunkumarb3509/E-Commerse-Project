-- Non-destructive migration for cart quantity/size, offer expiry & pricing, order status/Razorpay idempotency & inventory flags
ALTER TABLE product_offers
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0;

ALTER TABLE product_offers
  ALTER COLUMN discount_price TYPE DOUBLE PRECISION USING discount_price::double precision;

ALTER TABLE add_to_cart
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS selected_size VARCHAR(100);

ALTER TABLE customer_saved_order
  ADD COLUMN IF NOT EXISTS customer_id INTEGER;

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) NOT NULL DEFAULT 'ONLINE',
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS order_status VARCHAR(50) NOT NULL DEFAULT 'PLACED',
  ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(150),
  ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(150),
  ADD COLUMN IF NOT EXISTS stock_deducted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stock_restored BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'Order_razorpay_order_id_key'
  ) THEN
    CREATE UNIQUE INDEX "Order_razorpay_order_id_key" ON "Order"(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
  END IF;
END $$;

ALTER TABLE order_item
  ADD COLUMN IF NOT EXISTS selected_size VARCHAR(100),
  ADD COLUMN IF NOT EXISTS item_status VARCHAR(50) NOT NULL DEFAULT 'PLACED';
