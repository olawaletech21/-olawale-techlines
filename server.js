require("dotenv").config();
console.log("Brevo API key loaded:", Boolean(process.env.BREVO_API_KEY));
console.log("Test environment loaded:", process.env.TEST_ENV);
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const JWT_SECRET = process.env.JWT_SECRET;
const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;
const BUSINESS_WHATSAPP = process.env.BUSINESS_WHATSAPP || "2348069253444";

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("Set JWT_SECRET in .env to a random value of at least 32 characters.");
  process.exit(1);
}

const fs = require("fs");

const dataDir = path.join(__dirname, "data");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(path.join(dataDir, "olawale-techlines.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  country TEXT NOT NULL,
  flag TEXT DEFAULT '🌐',
  service TEXT NOT NULL,
  price_kobo INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  listing_id INTEGER NOT NULL,
  amount_kobo INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  paystack_reference TEXT,
  fulfilment_note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT,
  fulfilled_at TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id),
  
  FOREIGN KEY(listing_id) REFERENCES listings(id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);CREATE TABLE IF NOT EXISTS email_verifications (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);


const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || "";
if (adminEmail && adminPassword) {
  const existing = db.prepare(
    "SELECT id FROM users WHERE email=?"
  ).get(adminEmail);

  if (existing) {
    db.prepare(
      "UPDATE users SET role='admin' WHERE email=?"
    ).run(adminEmail);
  } else {
const listingCount = db.prepare("SELECT COUNT(*) AS n FROM listings").get().n;    

}
  const hash = bcrypt.hashSync(adminPassword, 12);
  db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')")
    .run(process.env.ADMIN_NAME || "Administrator", adminEmail, hash);
}
const listingCount = db.prepare("SELECT COUNT(*) AS n FROM listings").get().n;
if (listingCount === 0) {
  const insert = db.prepare("INSERT INTO listings(country,flag,service,price_kobo,quantity) VALUES(?,?,?,?,?)");
  const seed = [
    ["United States","🇺🇸","WhatsApp",450000,0],
    ["United Kingdom","🇬🇧","Telegram",380000,0],
    ["Canada","🇨🇦","WhatsApp",420000,0],
    ["Germany","🇩🇪","Instagram",400000,0],
    ["France","🇫🇷","Telegram",350000,0],
    ["India","🇮🇳","Other",220000,0]
  ];
  const tx = db.transaction(rows => rows.forEach(x => insert.run(...x)));
  tx(seed);
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.static(__dirname));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.use("/api/payments", rateLimit({ windowMs: 15 * 60 * 1000, limit: 25 }));

function safeUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
function makeToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
}
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    if (!token) throw new Error("Missing token");
    req.auth = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Please log in to continue." });
  }
}
function adminOnly(req, res, next) {
  if (req.auth?.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  next();
}
function cleanText(value, max=100) {
  return String(value || "").trim().slice(0,max);
}

app.get("/api/config", (req,res) => {
  res.json({ paystackReady: Boolean(PAYSTACK_SECRET_KEY && PAYSTACK_SECRET_KEY.startsWith("sk_")),
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    businessWhatsapp: BUSINESS_WHATSAPP });
});

app.get("/api/listings", (req,res) => {
  const rows = db.prepare("SELECT id,country,flag,service,price_kobo,quantity FROM listings WHERE active=1 AND quantity>0 ORDER BY country,service").all();
  res.json(rows);
});

app.post("/api/auth/send-code", async (req, res) => {
  const name = cleanText(req.body.name, 80);
  const email = cleanText(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || "");

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10) {
    return res.status(400).json({error:"Enter your name, valid email and password of at least 10 characters."});
  }

  if (!process.env.BREVO_API_KEY) {
    return res.status(503).json({error:"Email service is not configured."});
  }

  if (db.prepare("SELECT id FROM users WHERE email=?").get(email)) {
    return res.status(409).json({error:"An account with that email already exists."});
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = crypto.createHash("sha256").update(email + ":" + code).digest("hex");
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    db.prepare(`
      INSERT INTO email_verifications
      (email,name,password_hash,code_hash,expires_at,attempts)
      VALUES (?,?,?,?,?,0)
      ON CONFLICT(email) DO UPDATE SET
      name=excluded.name,
      password_hash=excluded.password_hash,
      code_hash=excluded.code_hash,
      expires_at=excluded.expires_at,
      attempts=0
    `).run(name,email,passwordHash,codeHash,Date.now()+600000);

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: {name:"OLAWALE TECHLINES",email:"youngrichie7744@gmail.com"},
        to: [{email}],
        subject: "Your OLAWALE TECHLINES verification code",
        textContent: `Your verification code is ${code}. It expires in 10 minutes.`
      })
    });

    if (!response.ok) {
      db.prepare("DELETE FROM email_verifications WHERE email=?").run(email);
      return res.status(502).json({error:"Email could not be sent. Please try again."});
    }

    res.json({ok:true,message:"Verification code sent to your email."});
  } catch (error) {
    console.error("Email error:",error.message);
    res.status(500).json({error:"Could not send verification code."});
  }
});
app.post("/api/auth/verify-code", async (req, res) => {
  const email = cleanText(req.body.email, 160).toLowerCase();
  const code = String(req.body.code || "").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({error:"Enter your email and 6-digit code."});
  }

  const pending = db.prepare(
    "SELECT * FROM email_verifications WHERE email=?"
  ).get(email);

  if (!pending) {
    return res.status(400).json({error:"Request a new code."});
  }

  if (Date.now() > pending.expires_at) {
    db.prepare("DELETE FROM email_verifications WHERE email=?").run(email);
    return res.status(400).json({error:"Code expired. Request a new one."});
  }

  if (pending.attempts >= 5) {
    db.prepare("DELETE FROM email_verifications WHERE email=?").run(email);
    return res.status(429).json({error:"Too many attempts. Request a new code."});
  }

  const submitted = crypto.createHash("sha256")
    .update(email + ":" + code).digest("hex");

  if (!crypto.timingSafeEqual(
    Buffer.from(submitted, "hex"),
    Buffer.from(pending.code_hash, "hex")
  )) {
    db.prepare(
      "UPDATE email_verifications SET attempts=attempts+1 WHERE email=?"
    ).run(email);

    return res.status(400).json({error:"Incorrect verification code."});
  }

  try {
    const createAccount = db.transaction(() => {
      const result = db.prepare(
        "INSERT INTO users(name,email,password_hash) VALUES(?,?,?)"
      ).run(pending.name, email, pending.password_hash);

      db.prepare(
        "DELETE FROM email_verifications WHERE email=?"
      ).run(email);

      return db.prepare(
        "SELECT * FROM users WHERE id=?"
      ).get(result.lastInsertRowid);
    });

    const user = createAccount();

    res.status(201).json({
      token: makeToken(user),
      user: safeUser(user)
    });
  } catch (error) {
    if (String(error.code).includes("SQLITE_CONSTRAINT")) {
      return res.status(409).json({
        error:"An account with that email already exists."
      });
    }

    res.status(500).json({error:"Could not create your account."});
  }
});
app.post("/api/auth/login", async (req,res) => {
  const email = cleanText(req.body.email,160).toLowerCase();
  const password = String(req.body.password || "");
  const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
  if (!user || !(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({ error: "Incorrect email or password." });
  res.json({ token: makeToken(user), user: safeUser(user) });
});

app.get("/api/me", auth, (req,res) => {
  const user = db.prepare("SELECT * FROM users WHERE id=?").get(req.auth.sub);
  if (!user) return res.status(401).json({ error: "Account not found." });
  res.json(safeUser(user));
});

app.get("/api/orders", auth, (req,res) => {
  const rows = req.auth.role === "admin"
    ? db.prepare(`SELECT o.*,u.name AS customer_name,u.email AS customer_email,l.country,l.service
                  FROM orders o JOIN users u ON u.id=o.user_id JOIN listings l ON l.id=o.listing_id
                  ORDER BY o.id DESC`).all()
    : db.prepare(`SELECT o.*,l.country,l.service FROM orders o JOIN listings l ON l.id=o.listing_id
                  WHERE o.user_id=? ORDER BY o.id DESC`).all(req.auth.sub);
  res.json(rows);
});

app.post("/api/payments/initialize", auth, async (req,res) => {
  if (!PAYSTACK_SECRET_KEY || !PAYSTACK_SECRET_KEY.startsWith("sk_")) {
    return res.status(503).json({ error: "Online payment is not configured yet. Please contact support." });
  }
  const listingId = Number(req.body.listingId);
  const listing = db.prepare("SELECT * FROM listings WHERE id=? AND active=1").get(listingId);
  if (!listing || listing.quantity < 1) return res.status(404).json({ error: "This listing is currently unavailable." });
  const user = db.prepare("SELECT * FROM users WHERE id=?").get(req.auth.sub);
  const reference = "OT-" + crypto.randomBytes(12).toString("hex").toUpperCase();
  const order = db.prepare("INSERT INTO orders(reference,user_id,listing_id,amount_kobo) VALUES(?,?,?,?)")
    .run(reference,user.id,listing.id,listing.price_kobo);
  try {
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: user.email,
        amount: listing.price_kobo,
        currency: "NGN",
        reference,
        callback_url: `${BASE_URL}/payment/callback`,
        metadata: { order_id: Number(order.lastInsertRowid), customer_name: user.name, listing_id: listing.id }
      })
    });
    const data = await response.json();
    if (!response.ok || !data.status || !data.data?.authorization_url) throw new Error(data.message || "Paystack initialization failed");
    db.prepare("UPDATE orders SET paystack_reference=? WHERE id=?").run(reference,order.lastInsertRowid);
    res.json({ authorizationUrl: data.data.authorization_url, reference });
  } catch (e) {
    db.prepare("UPDATE orders SET status='payment_error' WHERE id=?").run(order.lastInsertRowid);
    res.status(502).json({ error: "Could not start payment. Please try again or contact support." });
  }
});

async function verifyPaystack(reference) {
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` }
  });
  const body = await response.json();
  if (!response.ok || !body.status) throw new Error("Could not verify payment");
  return body.data;
}

async function confirmPayment(reference) {
  const order = db.prepare("SELECT * FROM orders WHERE reference=?").get(reference);
  if (!order) throw new Error("Order not found");
  if (order.status === "paid" || order.status === "fulfilled") return order;
  const payment = await verifyPaystack(reference);
  if (payment.status !== "success" || payment.reference !== reference ||
      Number(payment.amount) !== Number(order.amount_kobo) || payment.currency !== "NGN") {
    throw new Error("Payment details do not match this order");
  }
  const update = db.transaction(() => {
    const current = db.prepare("SELECT * FROM orders WHERE reference=?").get(reference);
    if (current.status === "paid" || current.status === "fulfilled") return;
    const stock = db.prepare("SELECT quantity FROM listings WHERE id=?").get(current.listing_id);
    if (!stock || stock.quantity < 1) {
      db.prepare("UPDATE orders SET status='paid_stock_review',paid_at=CURRENT_TIMESTAMP WHERE reference=?").run(reference);
      return;
    }
    db.prepare("UPDATE listings SET quantity=quantity-1 WHERE id=?").run(current.listing_id);
    db.prepare("UPDATE orders SET status='paid',paid_at=CURRENT_TIMESTAMP WHERE reference=?").run(reference);
  });
  update();
  return db.prepare("SELECT * FROM orders WHERE reference=?").get(reference);
}

app.get("/payment/callback", async (req,res) => {
  const reference = cleanText(req.query.reference,100);
  try {
    await confirmPayment(reference);
    res.redirect(`/?payment=verified&reference=${encodeURIComponent(reference)}`);
  } catch {
    res.redirect(`/?payment=check&reference=${encodeURIComponent(reference)}`);
  }
});

// Paystack webhook: verify the signature with the secret key, then independently verify transaction details.
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), async (req,res) => {
  if (!PAYSTACK_SECRET_KEY) return res.sendStatus(503);
  const signature = req.headers["x-paystack-signature"];
  const expected = crypto.createHmac("sha512",PAYSTACK_SECRET_KEY).update(req.body).digest("hex");
  if (!signature || signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(expected))) return res.sendStatus(401);
  let event;
  try { event = JSON.parse(req.body.toString("utf8")); } catch { return res.sendStatus(400); }
  if (event.event === "charge.success" && event.data?.reference) {
    try { await confirmPayment(event.data.reference); } catch (e) { console.error("Webhook verification:",e.message); }
  }
  res.sendStatus(200);
});

app.get("/api/admin/listings", auth, adminOnly, (req,res) => {
  res.json(db.prepare("SELECT * FROM listings ORDER BY id DESC").all());
});
app.post("/api/admin/listings", auth, adminOnly, (req,res) => {
  const country=cleanText(req.body.country,80), flag=cleanText(req.body.flag,8)||"🌐";
  const service=cleanText(req.body.service,40), price=Number(req.body.priceNaira), quantity=Number(req.body.quantity);
  if (!country || !service || !Number.isSafeInteger(price) || price<1 || !Number.isSafeInteger(quantity) || quantity<0)
    return res.status(400).json({error:"Enter a country, service, whole-number price and non-negative quantity."});
  const result=db.prepare("INSERT INTO listings(country,flag,service,price_kobo,quantity) VALUES(?,?,?,?,?)")
    .run(country,flag,service,price*100,quantity);
  res.status(201).json({id:result.lastInsertRowid});
});
app.patch("/api/admin/listings/:id", auth, adminOnly, (req,res) => {
  const id=Number(req.params.id), quantity=Number(req.body.quantity), active=req.body.active;
  if (!Number.isSafeInteger(id)) return res.status(400).json({error:"Invalid listing."});
  if (quantity!==undefined && (!Number.isSafeInteger(quantity)||quantity<0)) return res.status(400).json({error:"Quantity must be zero or more."});
  if (quantity!==undefined) db.prepare("UPDATE listings SET quantity=? WHERE id=?").run(quantity,id);
  if (active!==undefined) db.prepare("UPDATE listings SET active=? WHERE id=?").run(active?1:0,id);
  res.json({ok:true});
});
app.delete("/api/admin/listings/:id", auth, adminOnly, (req,res) => {
  db.prepare("UPDATE listings SET active=0 WHERE id=?").run(Number(req.params.id));
  res.json({ok:true});
});
app.patch("/api/admin/orders/:id/fulfil", auth, adminOnly, (req,res) => {
  const note=cleanText(req.body.note,1000);
  const result=db.prepare("UPDATE orders SET status='fulfilled',fulfilment_note=?,fulfilled_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('paid','paid_stock_review')").run(note,Number(req.params.id));
  if (!result.changes) return res.status(409).json({error:"Only paid orders can be marked fulfilled."});
  res.json({ok:true});
});

// CUSTOMER REVIEWS
app.get("/api/reviews", (req,res) => {
  const reviews = db.prepare(`
    SELECT r.id, r.rating, r.comment, r.created_at, u.name AS customer_name
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    WHERE r.status = 'approved'
    ORDER BY r.id DESC
  `).all();
  res.json(reviews);
});

app.post("/api/reviews", auth, (req,res) => {
  const rating = Number(req.body.rating);
  const comment = cleanText(req.body.comment, 1000);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({error:"Choose a rating from 1 to 5."});

  if (!comment || comment.length < 10)
    return res.status(400).json({error:"Your review must contain at least 10 characters."});

  const result = db.prepare(`
    INSERT INTO reviews(user_id, rating, comment)
    VALUES(?,?,?)
  `).run(req.auth.sub, rating, comment);

  res.status(201).json({ok:true, id:result.lastInsertRowid,
    message:"Your review has been submitted for approval."});
});

// ADMIN REVIEW MANAGEMENT
app.get("/api/admin/reviews", auth, adminOnly, (req,res) => {
  const reviews = db.prepare(`
    SELECT r.*, u.name AS customer_name, u.email AS customer_email
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    ORDER BY r.id DESC
  `).all();
  res.json(reviews);
});

app.patch("/api/admin/reviews/:id", auth, adminOnly, (req,res) => {
  const status = req.body.status;

  if (!["approved","rejected"].includes(status))
    return res.status(400).json({error:"Invalid review status."});

  const result = db.prepare(
    "UPDATE reviews SET status=? WHERE id=?"
  ).run(status, Number(req.params.id));

  if (!result.changes)
    return res.status(404).json({error:"Review not found."});

  res.json({ok:true});
});
      
app.get("*", (req,res) => res.sendFile(path.join(__dirname,"index.html")));
app.listen(PORT,() => console.log(`Olawale Techlines running at ${BASE_URL}`));
