CREATE TABLE IF NOT EXISTS store_sessions (
  token CHAR(64) PRIMARY KEY,
  user_id BIGINT NULL,
  admin_id BIGINT NULL,
  expires DATETIME NOT NULL,
  INDEX (expires), INDEX (user_id), INDEX (admin_id)
);
CREATE TABLE IF NOT EXISTS store_checkouts (order_ref VARCHAR(60) PRIMARY KEY, gateway_id INT NOT NULL, coupon_id INT NULL);

-- Older installations have non-auto-increment IDs for messages and reviews.
CREATE TABLE IF NOT EXISTS store_sequences (entity VARCHAR(32) PRIMARY KEY, last_id BIGINT NOT NULL);

CREATE TABLE IF NOT EXISTS store_archived_products (
  product_id INT NOT NULL PRIMARY KEY,
  archived_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
