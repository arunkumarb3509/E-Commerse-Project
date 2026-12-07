🛍️ E-Commerce Web Application (Node.js + Angular + PostgreSQL)
Welcome to the E-Commerce Web App — a full-stack, scalable solution built with Node.js (backend), Angular (frontend), and PostgreSQL (database) 🧩. This project is designed to handle real-world online shopping features with robust functionality and clean UI/UX.

✨ Key Features:

👥 Role-based login system for Customers and Sellers

🔐 Secure JWT authentication and OTP email verification

📦 Sellers can manage products, categories, subcategories, and inventory

🖼️ Support for file uploads (product images in binary format)

🛒 Customers can browse, add to cart, and place orders

🧾 Complete CRUD operations for product management

📡 Built with Express.js REST APIs and Prisma ORM

💻 Responsive design using Angular & Bootstrap

🚀 Perfect for learning modern web development, or using as a base for launching your own custom e-commerce platform!

## Backend setup

1. Install Node.js and PostgreSQL, then run `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `RESEND_API_KEY`,
   `EMAIL_FROM`, and a private `JWT_SECRET` containing at least 32 characters.
   Use a verified Resend sender address for `EMAIL_FROM`; keep the API key
   private and never commit `.env`.
3. For a new, empty PostgreSQL database only, apply
   `postgreSql Query Files/ecommerceUpdatedTable.sql`. Do not run that full
   create-table script against a database that already contains project data.
4. Generate the Prisma client with `npx prisma generate`, then start the API
   with `npm start`. The API listens on Render's `PORT` or port 5000 locally.

## Render deployment

Create a Render Web Service and PostgreSQL database. Set `DATABASE_URL`,
`RESEND_API_KEY`, `EMAIL_FROM`, and `JWT_SECRET` in the service's environment
settings. `EMAIL_FROM` must be a sender verified with Resend. Use
`npm install && npx prisma generate` as the build command and `npm start` as
the start command. Render supplies `PORT`.

The checked-in Prisma migration history does not describe the current
SQL-created database and includes destructive historical operations. Do not
run `prisma migrate deploy` against existing data until the migration history
has been safely baselined and reviewed.