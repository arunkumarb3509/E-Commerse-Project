// const express = require('express');
// const path = require('path');
// const cors = require('cors');
// const cookieParser = require('cookie-parser');
// const cron = require('node-cron');
// const dotenv = require('dotenv');

// dotenv.config();

// const indexRoutes = require('./Routes/index_route');
// const { cleanupExpiredOTPs } = require('./Controllers/Public Controllers/signIn_Controller/cleanupOTP');
// const { deactivateExpiredOffers } = require('./Services/Private Services/product_Service/productOffers.service');

// const app = express();
// const PORT = process.env.PORT || 5000;

// // Middlewares
// app.use(cookieParser());
// app.use(express.json());
// app.use(cors({
//   credentials: true,
//   origin: ['http://localhost:3000', 'http://localhost:4200','https://shiny-fox-650360.netlify.app/']
// }));
// app.use('/assets', express.static(path.join(__dirname, 'assets')));

// // Routes
// app.get('/', (req, res) => {
//   res.json({ message: "sample api" });
// });

// app.use('/api', indexRoutes);

// // Scheduled Tasks
// cron.schedule('*/5 * * * *', () => {
//   cleanupExpiredOTPs();
//   deactivateExpiredOffers().catch((err) => console.error('Offer expiry cron error:', err));
// });

// // Deactivate any previously expired offers on startup
// deactivateExpiredOffers().catch((err) => console.error('Startup offer expiry check error:', err));

// // Server Listen
// app.listen(PORT,"0.0.0.0", () => {
//   console.log(`Server running on port ${PORT}`);
// });


const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const cron = require('node-cron');
const dotenv = require('dotenv');

dotenv.config();

const indexRoutes = require('./Routes/index_route');
const { cleanupExpiredOTPs } = require('./Controllers/Public Controllers/signIn_Controller/cleanupOTP');
const { deactivateExpiredOffers } = require('./Services/Private Services/product_Service/productOffers.service');

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:4200',
  'https://shiny-fox-650360.netlify.app'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked: ${origin}`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/assets', express.static(path.join(__dirname, 'assets')));

app.get('/', (req, res) => {
  res.json({ message: 'sample api' });
});

app.use('/api', indexRoutes);
const dbUrl = new URL(process.env.DATABASE_URL);

console.log("Backend DB Host:", dbUrl.hostname);
console.log("Backend DB Name:", dbUrl.pathname);
console.log("Backend DB Schema:", dbUrl.searchParams.get("schema") || "public");
cron.schedule('*/5 * * * *', () => {
  cleanupExpiredOTPs();
  deactivateExpiredOffers().catch((err) =>
    console.error('Offer expiry cron error:', err)
  );
});

deactivateExpiredOffers().catch((err) =>
  console.error('Startup offer expiry check error:', err)
);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
