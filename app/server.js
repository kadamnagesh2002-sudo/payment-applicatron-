require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const Stripe = require('stripe');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Stripe (TEST MODE) ---
// Get a free test secret key from https://dashboard.stripe.com/test/apikeys
// Never put real/live keys in code or git. Always load from env vars / secrets.
const stripe = Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_replace_me');

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, httpOnly: true, maxAge: 1000 * 60 * 60 } // 1 hour
}));

// --- Demo user store ---
// In a REAL app: use a database (Postgres/Mongo), never hardcode users.
// Password below is "password123" hashed with bcrypt at startup.
const users = {};
(async () => {
  const hash = await bcrypt.hash('password123', 10);
  users['demo@example.com'] = { passwordHash: hash };
})();

// --- Auth middleware ---
function requireLogin(req, res, next) {
  if (req.session && req.session.userEmail) return next();
  return res.redirect('/login');
}

// --- Routes ---
app.get('/', (req, res) => res.redirect('/login'));

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users[email];
  if (!user) return res.redirect('/login?error=1');

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return res.redirect('/login?error=1');

  req.session.userEmail = email;
  res.redirect('/dashboard');
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

app.get('/dashboard', requireLogin, (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard.html'));
});

// Create a Stripe Checkout session (test mode)
app.post('/create-checkout-session', requireLogin, async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: 'Demo Product' },
          unit_amount: 2000 // $20.00
        },
        quantity: 1
      }],
      success_url: `${req.protocol}://${req.get('host')}/success`,
      cancel_url: `${req.protocol}://${req.get('host')}/dashboard`
    });
    res.redirect(303, session.url);
  } catch (err) {
    console.error(err);
    res.status(500).send('Payment session could not be created. Check your Stripe test key.');
  }
});

app.get('/success', requireLogin, (req, res) => {
  res.send('<h1>Payment successful (test mode)</h1><a href="/dashboard">Back to dashboard</a>');
});

// Health check endpoint (used by Kubernetes liveness/readiness probes)
app.get('/healthz', (req, res) => res.status(200).send('ok'));

app.listen(PORT, () => console.log(`App running on port ${PORT}`));
