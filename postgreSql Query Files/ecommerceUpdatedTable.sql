-- /*
-- PostgreSQL 17 - E-commerce database schema
-- Prepared from the supplied SQL file.

-- IMPORTANT:
-- 1. Run the CREATE TABLE section first, in the order shown.
-- 2. Run the SEQUENCE / INITIAL DATA section after table creation.
-- 3. SELECT statements are grouped separately.
-- 4. DELETE and DROP statements are maintenance commands. They are commented out
--    so they cannot accidentally delete data if you execute the whole file.
-- 5. Existing column names have been preserved.
-- */

-- -- =========================================================
-- -- 1. CREATE TABLE QUERIES (run in this order)
-- -- =========================================================

-- -- 1. User signup
-- CREATE TABLE user_registration (
--     id SERIAL PRIMARY KEY,
--     first_name VARCHAR(255) NOT NULL,
--     last_name VARCHAR(255) NOT NULL,
--     email VARCHAR(100) NOT NULL UNIQUE,
--     phone VARCHAR(255),
--     customer_type VARCHAR(50)
-- );

-- -- 2. User address
-- CREATE TABLE user_address (
--     id SERIAL PRIMARY KEY,
--     address VARCHAR(255) NOT NULL,
--     state VARCHAR(255) NOT NULL,
--     city VARCHAR(100) NOT NULL,
--     zip_code VARCHAR(50),
--     user_id INT,
--     FOREIGN KEY (user_id) REFERENCES user_registration(id) ON DELETE CASCADE
-- );

-- -- 3. Login account
-- CREATE TABLE login_account (
--     id SERIAL PRIMARY KEY,
--     email VARCHAR(100) NOT NULL UNIQUE,
--     password VARCHAR(255) NOT NULL,
--     active BOOLEAN DEFAULT TRUE,
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     expired_date TIMESTAMP
-- );

-- -- 4. OTP verification
-- CREATE TABLE otp_verification (
--     id SERIAL PRIMARY KEY,
--     email VARCHAR(100) NOT NULL UNIQUE,
--     otp VARCHAR(10) NOT NULL,
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     expired_date TIMESTAMP,
--     verified BOOLEAN DEFAULT FALSE,
--     workflow VARCHAR(50) DEFAULT 'initial',
--     token VARCHAR(255)
-- );

-- -- 5. Roles
-- CREATE TABLE roles (
--     role_id SERIAL PRIMARY KEY,
--     role_name VARCHAR(50) NOT NULL UNIQUE,
--     description TEXT,
--     role_type VARCHAR(50)
-- );

-- -- 6. User roles
-- CREATE TABLE user_roles (
--     id SERIAL PRIMARY KEY,
--     user_id INT NOT NULL,
--     role_id INT NOT NULL,
--     FOREIGN KEY (user_id) REFERENCES user_registration(id),
--     FOREIGN KEY (role_id) REFERENCES roles(role_id)
-- );

-- -- 7. Business profile
-- -- The original file created business_profile but selected/dropped "BusinessProfile".
-- -- Use the actual table name consistently; no column names have been changed.
-- CREATE TABLE business_profile (
--     id SERIAL PRIMARY KEY,
--     company_name VARCHAR(100) NOT NULL,
--     companyOwner_name VARCHAR(100) NOT NULL,
--     email VARCHAR(100) NOT NULL UNIQUE,
--     whatsapp_number VARCHAR(20),
--     website_URL VARCHAR(100),
--     street_address VARCHAR(100) NOT NULL,
--     city VARCHAR(50) NOT NULL,
--     state VARCHAR(50) NOT NULL,
--     country VARCHAR(50) NOT NULL,
--     zipcode VARCHAR(20) NOT NULL,
--     phone VARCHAR(20),
--     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
-- );

-- -- 8. Category types
-- CREATE TABLE category_types (
--     category_type_id SERIAL PRIMARY KEY,
--     type_name VARCHAR(100) NOT NULL
-- );

-- -- 9. Main categories
-- CREATE TABLE main_categories (
--     category_id SERIAL PRIMARY KEY,
--     category_name VARCHAR(100) UNIQUE NOT NULL,
--     category_description TEXT,
--     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
-- );

-- -- 10. Subcategories
-- CREATE TABLE subcategories (
--     subcategory_id SERIAL PRIMARY KEY,
--     category_id INT NOT NULL,
--     category_type_id INT NOT NULL,
--     subcategory_name VARCHAR(100) NOT NULL,
--     subcategory_description TEXT,
--     images BYTEA,
--     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (category_id)
--         REFERENCES main_categories(category_id) ON DELETE CASCADE,
--     FOREIGN KEY (category_type_id)
--         REFERENCES category_types(category_type_id) ON DELETE CASCADE
-- );

-- -- 11. Products
-- -- FIX: category_type_id references category_types, because that is the
-- -- table where category_type_id is the PRIMARY KEY.
-- -- product_code is made UNIQUE only once (not duplicated).
-- CREATE TABLE products (
--     product_id SERIAL PRIMARY KEY,
--     category_id INT,
--     subcategory_id INT,
--     category_type_id INT,
--     material_type TEXT,
--     product_code VARCHAR(255) UNIQUE,
--     product_name VARCHAR(255) NOT NULL,
--     brand VARCHAR(255) NOT NULL,
--     price DOUBLE PRECISION NOT NULL,
--     total_stock INT NOT NULL,
--     stock_quantity INT NOT NULL,
--     reorder_level INT NOT NULL,
--     availability VARCHAR(255) NOT NULL,
--     product_description TEXT NOT NULL,
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     modified_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     created_by VARCHAR(255) NOT NULL,
--     modified_by VARCHAR(255) NOT NULL,
--     FOREIGN KEY (subcategory_id) REFERENCES subcategories(subcategory_id),
--     FOREIGN KEY (category_id) REFERENCES main_categories(category_id),
--     FOREIGN KEY (category_type_id) REFERENCES category_types(category_type_id)
-- );

-- -- 12. SEO information
-- CREATE TABLE seo_information (
--     seo_id SERIAL PRIMARY KEY,
--     product_id INT,
--     meta_title VARCHAR(255),
--     meta_description TEXT,
--     keywords TEXT,
--     care_instructions TEXT,
--     return_policy TEXT,
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     modified_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (product_id) REFERENCES products(product_id)
-- );

-- -- 13. Shipping information
-- CREATE TABLE shipping_information (
--     shipping_id SERIAL PRIMARY KEY,
--     product_id INT,
--     weight DECIMAL(10, 2),
--     dimensions VARCHAR(255),
--     shipping_class VARCHAR(255),
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     modified_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (product_id) REFERENCES products(product_id)
-- );

-- -- 14. Product size
-- CREATE TABLE product_size (
--     id SERIAL PRIMARY KEY,
--     product_id INT NOT NULL,
--     size_id VARCHAR(255),
--     total_quantity INT,
--     stock_quantity INT,
--     FOREIGN KEY (product_id) REFERENCES products(product_id)
-- );

-- -- 15. Product image
-- CREATE TABLE product_image (
--     id SERIAL PRIMARY KEY,
--     product_id INT,
--     image_id SERIAL,
--     images BYTEA,
--     image_name VARCHAR(255),
--     image_title VARCHAR(255),
--     image_url VARCHAR(255),
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     modified_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     created_by INT,
--     modified_by INT,
--     FOREIGN KEY (product_id) REFERENCES products(product_id)
-- );

-- -- 16. Product offers
-- -- CREATE TABLE IF NOT EXISTS product_offers (
-- --     offer_id SERIAL PRIMARY KEY,
-- --     product_id INT NOT NULL,
-- --     offer_name VARCHAR(100) NOT NULL,
-- --     description VARCHAR(255) NOT NULL,
-- --     discount_percentage INT CHECK (discount_percentage BETWEEN 1 AND 100),
-- --     discount_price INT,
-- --     start_date TIMESTAMP NOT NULL,
-- --     end_date TIMESTAMP NOT NULL,
-- --     expired_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
-- --     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
-- --     modified_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
-- --     created_by VARCHAR(255) NOT NULL,
-- --     modified_by VARCHAR(255) NOT NULL,
-- --     FOREIGN KEY (product_id) REFERENCES products(product_id)
-- -- );


-- CREATE TABLE IF NOT EXISTS public.product_offers (
--     offer_id SERIAL PRIMARY KEY,

--     product_id INTEGER NOT NULL,

--     offer_name VARCHAR(100) NOT NULL,

--     description VARCHAR(255) NOT NULL,

--     discount_percentage INTEGER,

--     discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,

--     discount_price DOUBLE PRECISION,

--     start_date TIMESTAMP(6) NOT NULL,

--     end_date TIMESTAMP(6) NOT NULL,

--     expired_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

--     is_active BOOLEAN NOT NULL DEFAULT TRUE,

--     created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

--     modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

--     created_by VARCHAR(255) NOT NULL,

--     modified_by VARCHAR(255) NOT NULL,

--     CONSTRAINT product_offers_product_id_fkey
--         FOREIGN KEY (product_id)
--         REFERENCES public.products(product_id)
--         ON DELETE NO ACTION
--         ON UPDATE NO ACTION
-- );

-- -- 17. Add to cart
-- CREATE TABLE add_to_cart (
--     cart_id SERIAL PRIMARY KEY,
--     product_id INT NOT NULL,
--     customer_id INT,
--     guest_user_id VARCHAR(255),
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     modified_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     created_at VARCHAR(255) NOT NULL,
--     modified_at VARCHAR(255) NOT NULL,
--     FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
--     FOREIGN KEY (customer_id) REFERENCES user_registration(id) ON DELETE CASCADE
-- );

-- -- 18. Customer saved order
-- CREATE TABLE customer_saved_order (
--     saved_order_id SERIAL PRIMARY KEY,
--     product_id INT NOT NULL,
--     guest_user_id VARCHAR(255),
--     created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
-- );

-- -- 19. Customer addresses, orders, and order items used by checkout APIs
-- CREATE TABLE customer_address (
--     customer_address_id SERIAL PRIMARY KEY,
--     customer_id INT NOT NULL,
--     address VARCHAR(255) NOT NULL,
--     city VARCHAR(100) NOT NULL,
--     state VARCHAR(255) NOT NULL,
--     zip_code VARCHAR(50) NOT NULL,
--     phone VARCHAR(50) NOT NULL,
--     payment_method VARCHAR(50) NOT NULL,
--     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (customer_id) REFERENCES user_registration(id) ON DELETE CASCADE
-- );

-- CREATE TABLE "Order" (
--     order_id SERIAL PRIMARY KEY,
--     customer_id INT NOT NULL,
--     address_id INT NOT NULL,
--     total_amount DOUBLE PRECISION NOT NULL,
--     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (customer_id) REFERENCES user_registration(id) ON DELETE CASCADE,
--     FOREIGN KEY (address_id) REFERENCES customer_address(customer_address_id)
-- );

-- CREATE TABLE order_item (
--     order_item_id SERIAL PRIMARY KEY,
--     order_id INT NOT NULL,
--     product_id INT NOT NULL,
--     quantity INT NOT NULL,
--     price DOUBLE PRECISION NOT NULL,
--     discount_price DOUBLE PRECISION NOT NULL,
--     FOREIGN KEY (order_id) REFERENCES "Order"(order_id) ON DELETE CASCADE,
--     FOREIGN KEY (product_id) REFERENCES products(product_id)
-- );


-- -- =========================================================
-- -- 2. SEQUENCE RESET QUERIES (run after creating the tables)
-- -- =========================================================

-- ALTER SEQUENCE category_types_category_type_id_seq RESTART WITH 200001;
-- ALTER SEQUENCE main_categories_category_id_seq RESTART WITH 1001;
-- ALTER SEQUENCE subcategories_subcategory_id_seq RESTART WITH 5001;
-- ALTER SEQUENCE products_product_id_seq RESTART WITH 2000000;
-- ALTER SEQUENCE seo_information_seo_id_seq RESTART WITH 7000;
-- ALTER SEQUENCE shipping_information_shipping_id_seq RESTART WITH 80000;
-- ALTER SEQUENCE product_image_image_id_seq RESTART WITH 500;
-- ALTER SEQUENCE product_offers_offer_id_seq RESTART WITH 700;
-- ALTER SEQUENCE add_to_cart_cart_id_seq RESTART WITH 4500;
-- ALTER SEQUENCE customer_saved_order_saved_order_id_seq RESTART WITH 15000;

-- -- =========================================================
-- -- 3. INITIAL DATA QUERIES (optional; run after table creation)
-- -- =========================================================

-- INSERT INTO roles (role_id, role_name, description, role_type)
-- VALUES
--     (1, 'Customer', 'Regular customer with basic access', 'System'),
--     (2, 'Seller', 'Seller with additional access for managing their store', 'System');

-- INSERT INTO category_types (type_name) VALUES
--     ('Tops'),
--     ('Bottoms'),
--     ('Outerwear'),
--     ('Activewear'),
--     ('Underwear'),
--     ('Accessories'),
--     ('Dresses'),
--     ('Loungewear'),
--     ('Formal Wear'),
--     ('Footwear'),
--     ('Socks');


-- -- =========================================================
-- -- 4. SELECT QUERIES (run individually whenever needed)
-- -- =========================================================

-- -- User signup
-- -- SELECT * FROM user_registration;

-- -- User address
-- -- SELECT * FROM user_address;

-- -- Login account
-- -- SELECT * FROM login_account;

-- -- OTP verification
-- -- SELECT * FROM otp_verification;

-- -- Roles
-- -- SELECT * FROM roles;

-- -- User roles
-- -- SELECT * FROM user_roles;

-- -- Business profile
-- -- SELECT * FROM business_profile;

-- -- Category types
-- -- SELECT * FROM category_types;

-- -- Main categories
-- -- SELECT * FROM main_categories;

-- -- Subcategories
-- -- SELECT * FROM subcategories;

-- -- Products
-- -- SELECT * FROM products;

-- -- SEO information
-- -- SELECT * FROM seo_information;

-- -- Shipping information
-- -- SELECT * FROM shipping_information;

-- -- Product size
-- -- SELECT * FROM product_size;

-- -- Product image
-- -- SELECT * FROM product_image;

-- -- Product offers
-- -- SELECT * FROM product_offers;

-- -- Add to cart
-- -- SELECT * FROM add_to_cart;

-- -- Customer saved order
-- -- SELECT * FROM customer_saved_order;


-- -- =========================================================
-- -- 5. DELETE / TRUNCATE QUERIES (run individually only if intended)
-- -- =========================================================

-- -- DELETE FROM user_registration WHERE id = 1;
-- -- DELETE FROM user_address WHERE id = 1;
-- -- DELETE FROM otp_verification WHERE id = 9;
-- -- DELETE FROM seo_information WHERE seo_id = 7003;
-- -- TRUNCATE TABLE products CASCADE;


-- -- =========================================================
-- -- 6. DROP TABLE QUERIES (run individually only if you intend to delete tables)
-- -- Drop child tables before parent tables because of foreign keys.
-- -- These are intentionally commented out for safety.
-- -- =========================================================

-- -- DROP TABLE customer_saved_order;
-- DROP TABLE add_to_cart;
-- DROP TABLE product_offers;
-- DROP TABLE product_image;
-- DROP TABLE product_size;
-- DROP TABLE shipping_information;
-- DROP TABLE seo_information;
-- DROP TABLE products;
-- DROP TABLE subcategories;
-- DROP TABLE main_categories;
-- DROP TABLE category_types;
-- DROP TABLE business_profile;
-- DROP TABLE user_roles;
-- DROP TABLE roles;
-- DROP TABLE otp_verification;
-- DROP TABLE login_account;
-- DROP TABLE user_address;
-- DROP TABLE user_registration;



---------------------------------------


# PostgreSQL 17 – Corrected E-commerce Database Schema

**Important:** This script is intended for a fresh, empty PostgreSQL database. Do not run it on your existing Render database if it already contains tables or data.

sql
-- =========================================================
-- 1. CREATE TABLES
-- =========================================================

-- 1. User registration
CREATE TABLE user_registration (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(255),
    customer_type VARCHAR(50)
);

-- 2. User address
CREATE TABLE user_address (
    id SERIAL PRIMARY KEY,
    address VARCHAR(255) NOT NULL,
    state VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    zip_code VARCHAR(50),
    user_id INTEGER,
    FOREIGN KEY (user_id)
        REFERENCES user_registration(id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION
);

-- 3. Login account
CREATE TABLE login_account (
    id SERIAL PRIMARY KEY,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    active BOOLEAN DEFAULT TRUE,
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    expired_date TIMESTAMP(6)
);

-- 4. OTP verification
CREATE TABLE otp_verification (
    id SERIAL PRIMARY KEY,
    email VARCHAR(100) NOT NULL UNIQUE,
    otp VARCHAR(10) NOT NULL,
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    expired_date TIMESTAMP(6),
    verified BOOLEAN DEFAULT FALSE,
    workflow VARCHAR(50) DEFAULT 'initial',
    token VARCHAR(255)
);

-- 5. Roles
CREATE TABLE roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    role_type VARCHAR(50)
);

-- 6. User roles
CREATE TABLE user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    FOREIGN KEY (user_id)
        REFERENCES user_registration(id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,
    FOREIGN KEY (role_id)
        REFERENCES roles(role_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 7. Business profile
CREATE TABLE business_profile (
    id SERIAL PRIMARY KEY,
    seller_id INTEGER UNIQUE,
    company_name VARCHAR(100) NOT NULL,
    companyowner_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    whatsapp_number VARCHAR(20),
    website_url VARCHAR(100),
    street_address VARCHAR(100) NOT NULL,
    city VARCHAR(50) NOT NULL,
    country VARCHAR(50) NOT NULL,
    state VARCHAR(50) NOT NULL,
    zipcode VARCHAR(20) NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id)
        REFERENCES user_registration(id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 8. Category types
CREATE TABLE category_types (
    category_type_id SERIAL PRIMARY KEY,
    type_name VARCHAR(100) NOT NULL
);

-- 9. Main categories
CREATE TABLE main_categories (
    category_id SERIAL PRIMARY KEY,
    seller_id INTEGER,
    category_name VARCHAR(100) NOT NULL,
    category_description TEXT,
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT main_categories_seller_id_category_name_key
        UNIQUE (seller_id, category_name),
    FOREIGN KEY (seller_id)
        REFERENCES user_registration(id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

CREATE INDEX main_categories_seller_id_idx
ON main_categories(seller_id);

-- 10. Subcategories
CREATE TABLE subcategories (
    subcategory_id SERIAL PRIMARY KEY,
    seller_id INTEGER,
    category_id INTEGER NOT NULL,
    category_type_id INTEGER NOT NULL,
    subcategory_name VARCHAR(100) NOT NULL,
    subcategory_description TEXT,
    images BYTEA,
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id)
        REFERENCES user_registration(id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,
    FOREIGN KEY (category_id)
        REFERENCES main_categories(category_id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION,
    FOREIGN KEY (category_type_id)
        REFERENCES category_types(category_type_id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION
);

CREATE INDEX subcategories_seller_id_idx
ON subcategories(seller_id);

CREATE INDEX subcategories_category_id_idx
ON subcategories(category_id);

-- 11. Products
CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    seller_id INTEGER,
    category_id INTEGER,
    subcategory_id INTEGER,
    category_type_id INTEGER,
    material_type TEXT,
    product_code VARCHAR(255) UNIQUE,
    product_name VARCHAR(255) NOT NULL,
    brand VARCHAR(255) NOT NULL,
    price DOUBLE PRECISION NOT NULL,
    total_stock INTEGER NOT NULL,
    stock_quantity INTEGER NOT NULL,
    reorder_level INTEGER NOT NULL,
    availability VARCHAR(255) NOT NULL,
    product_description TEXT NOT NULL,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255) NOT NULL,
    modified_by VARCHAR(255) NOT NULL,
    FOREIGN KEY (seller_id)
        REFERENCES user_registration(id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,
    FOREIGN KEY (subcategory_id)
        REFERENCES subcategories(subcategory_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,
    FOREIGN KEY (category_id)
        REFERENCES main_categories(category_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,
    FOREIGN KEY (category_type_id)
        REFERENCES category_types(category_type_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

CREATE INDEX products_seller_id_idx ON products(seller_id);
CREATE INDEX products_is_published_idx ON products(is_published);

-- 12. SEO information
CREATE TABLE seo_information (
    seo_id SERIAL PRIMARY KEY,
    product_id INTEGER,
    meta_title VARCHAR(255),
    meta_description TEXT,
    keywords TEXT,
    care_instructions TEXT,
    return_policy TEXT,
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 13. Shipping information
CREATE TABLE shipping_information (
    shipping_id SERIAL PRIMARY KEY,
    product_id INTEGER,
    weight DECIMAL(10, 2),
    dimensions VARCHAR(255),
    shipping_class VARCHAR(255),
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 14. Product size
CREATE TABLE product_size (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    size_id VARCHAR(255),
    total_quantity INTEGER,
    stock_quantity INTEGER,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 15. Product image
CREATE TABLE product_image (
    id SERIAL PRIMARY KEY,
    product_id INTEGER,
    image_id SERIAL,
    images BYTEA,
    image_name VARCHAR(255),
    image_title VARCHAR(255),
    image_url VARCHAR(255),
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    modified_by INTEGER,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 16. Product offers
CREATE TABLE product_offers (
    offer_id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    offer_name VARCHAR(100) NOT NULL,
    description VARCHAR(255) NOT NULL,
    discount_percentage INTEGER,
    discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    discount_price DOUBLE PRECISION,
    start_date TIMESTAMP(6) NOT NULL,
    end_date TIMESTAMP(6) NOT NULL,
    expired_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255) NOT NULL,
    modified_by VARCHAR(255) NOT NULL,
    CONSTRAINT product_offers_product_id_fkey
        FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 17. Add to cart
CREATE TABLE add_to_cart (
    cart_id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    customer_id INTEGER,
    guest_user_id VARCHAR(255),
    quantity INTEGER NOT NULL DEFAULT 1,
    selected_size VARCHAR(100),
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    modified_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    created_at VARCHAR(255) NOT NULL,
    modified_at VARCHAR(255) NOT NULL,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION,
    FOREIGN KEY (customer_id)
        REFERENCES user_registration(id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION
);

-- 18. Customer saved order
CREATE TABLE customer_saved_order (
    saved_order_id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    customer_id INTEGER,
    guest_user_id VARCHAR(255),
    created_date TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION
);

-- 19. Customer address
CREATE TABLE customer_address (
    customer_address_id SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(255) NOT NULL,
    zip_code VARCHAR(50) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id)
        REFERENCES user_registration(id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION
);

-- 20. Order
CREATE TABLE "Order" (
    order_id SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    address_id INTEGER NOT NULL,
    total_amount DOUBLE PRECISION NOT NULL,
    discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'ONLINE',
    payment_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    order_status VARCHAR(50) NOT NULL DEFAULT 'PLACED',
    razorpay_order_id VARCHAR(150) UNIQUE,
    razorpay_payment_id VARCHAR(150),
    stock_deducted BOOLEAN NOT NULL DEFAULT FALSE,
    stock_restored BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id)
        REFERENCES user_registration(id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION,
    FOREIGN KEY (address_id)
        REFERENCES customer_address(customer_address_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

-- 21. Order item
CREATE TABLE order_item (
    order_item_id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price DOUBLE PRECISION NOT NULL,
    discount_price DOUBLE PRECISION NOT NULL,
    selected_size VARCHAR(100),
    item_status VARCHAR(50) NOT NULL DEFAULT 'PLACED',
    FOREIGN KEY (order_id)
        REFERENCES "Order"(order_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,
    FOREIGN KEY (product_id)
        REFERENCES products(product_id)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);


-- =========================================================
-- 2. SEQUENCE STARTING NUMBERS
-- Run after creating all tables and before inserting seed data.
-- Each auto-increment column has its own sequence.
-- =========================================================

ALTER SEQUENCE user_registration_id_seq RESTART WITH 10001;
ALTER SEQUENCE user_address_id_seq RESTART WITH 11001;
ALTER SEQUENCE login_account_id_seq RESTART WITH 12001;
ALTER SEQUENCE otp_verification_id_seq RESTART WITH 13001;
ALTER SEQUENCE roles_role_id_seq RESTART WITH 3;
ALTER SEQUENCE user_roles_id_seq RESTART WITH 14001;
ALTER SEQUENCE business_profile_id_seq RESTART WITH 15001;

ALTER SEQUENCE category_types_category_type_id_seq RESTART WITH 200001;
ALTER SEQUENCE main_categories_category_id_seq RESTART WITH 1001;
ALTER SEQUENCE subcategories_subcategory_id_seq RESTART WITH 5001;

ALTER SEQUENCE products_product_id_seq RESTART WITH 2000000;
ALTER SEQUENCE seo_information_seo_id_seq RESTART WITH 7000;
ALTER SEQUENCE shipping_information_shipping_id_seq RESTART WITH 80000;
ALTER SEQUENCE product_size_id_seq RESTART WITH 90000;

ALTER SEQUENCE product_image_id_seq RESTART WITH 91000;
ALTER SEQUENCE product_image_image_id_seq RESTART WITH 500;

ALTER SEQUENCE product_offers_offer_id_seq RESTART WITH 700;
ALTER SEQUENCE add_to_cart_cart_id_seq RESTART WITH 4500;
ALTER SEQUENCE customer_saved_order_saved_order_id_seq RESTART WITH 15000;
ALTER SEQUENCE customer_address_customer_address_id_seq RESTART WITH 16000;

ALTER SEQUENCE "Order_order_id_seq" RESTART WITH 17000;
ALTER SEQUENCE order_item_order_item_id_seq RESTART WITH 18000;


-- =========================================================
-- 3. INITIAL DATA
-- =========================================================

INSERT INTO roles (role_id, role_name, description, role_type)
VALUES
    (1, 'Customer', 'Regular customer with basic access', 'System'),
    (2, 'Seller', 'Seller with additional access for managing their store', 'System');

INSERT INTO category_types (type_name)
VALUES
    ('Tops'),
    ('Bottoms'),
    ('Outerwear'),
    ('Activewear'),
    ('Underwear'),
    ('Accessories'),
    ('Dresses'),
    ('Loungewear'),
    ('Formal Wear'),
    ('Footwear'),
    ('Socks');


-- =========================================================
-- 4. VERIFY TABLES AND SEQUENCES
-- =========================================================

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

SELECT * FROM roles;
SELECT * FROM category_types;

-- Example:
-- SELECT * FROM products;
-- SELECT * FROM product_offers;
-- SELECT * FROM "Order";
-- SELECT * FROM order_item;


-- =========================================================
-- 5. OPTIONAL MAINTENANCE QUERIES
-- Run individually only when required.
-- =========================================================

-- DELETE FROM user_registration WHERE id = 10001;
-- DELETE FROM user_address WHERE id = 11001;
-- DELETE FROM otp_verification WHERE id = 13001;
-- DELETE FROM seo_information WHERE seo_id = 7000;

-- Do not run this unless you intentionally want to delete product data:
-- TRUNCATE TABLE products CASCADE;


-- =========================================================
-- 6. OPTIONAL DROP TABLE QUERIES
-- These are intentionally commented out.
-- =========================================================

-- DROP TABLE order_item;
-- DROP TABLE "Order";
-- DROP TABLE customer_address;
-- DROP TABLE customer_saved_order;
-- DROP TABLE add_to_cart;
-- DROP TABLE product_offers;
-- DROP TABLE product_image;
-- DROP TABLE product_size;
-- DROP TABLE shipping_information;
-- DROP TABLE seo_information;
-- DROP TABLE products;
-- DROP TABLE subcategories;
-- DROP TABLE main_categories;
-- DROP TABLE category_types;
-- DROP TABLE business_profile;
-- DROP TABLE user_roles;
-- DROP TABLE roles;
-- DROP TABLE otp_verification;
-- DROP TABLE login_account;
-- DROP TABLE user_address;
-- DROP TABLE user_registration;

