OLAWALE TECHLINES — FULL-STACK STARTER
=====================================

This version includes:
- Responsive storefront
- Customer registration and login
- Customer order history
- Admin role and inventory dashboard
- Manual inventory quantity management
- Paystack hosted checkout initialization
- Server-side Paystack transaction verification
- Paystack webhook signature validation
- Paid orders can be marked fulfilled manually

REQUIREMENTS
- Node.js 18 or newer
- A Paystack account with the required business/product approval for your intended use
- A server/host that supports Node.js and persistent storage

RUN LOCALLY
1. Extract the ZIP.
2. Open a terminal in the extracted folder.
3. Run: npm install
4. Copy .env.example to .env
5. Edit .env:
   - Set BASE_URL to your local or deployed URL.
   - Add your Paystack TEST secret key (sk_test_...) and public key (pk_test_...).
   - Set a random JWT_SECRET of at least 32 characters.
   - Change ADMIN_EMAIL and ADMIN_PASSWORD to your own private admin login.
6. Run: npm start
7. Open http://localhost:3000

PAYSTACK SETUP
- Start with Paystack TEST keys. Do not use live keys until you have tested the complete flow.
- Set your Paystack webhook URL to: https://YOUR-DOMAIN/api/payments/webhook
- Configure BASE_URL to your real HTTPS domain.
- The secret key is used only by server.js and must remain in .env on the server.
- Never paste secret keys into public JavaScript, HTML, GitHub, or chat.
- A successful redirect alone is not proof of payment. This app verifies the transaction server-side and checks amount, currency and reference.
- The server also validates Paystack webhook signatures and re-verifies the transaction.

IMPORTANT PRODUCTION WORK
This is a deployable starter, not a completed/approved live business. Before accepting real money:
- Use HTTPS.
- Change all default credentials and protect the .env file.
- Use a persistent disk/managed database. SQLite is suitable for a small single-server starter; use managed PostgreSQL for multi-instance/high-volume hosting.
- Add backups, monitoring, admin audit logs, password reset, email verification, stronger account protections and privacy/terms/refund policies.
- Test failed, abandoned, duplicate and delayed payment cases.
- Confirm stock and fulfilment policies. Manual fulfilment is not automatic delivery.
- Confirm with Paystack that your business model and the specific virtual-number services are permitted under their current terms and applicable laws. Do not sell numbers for account verification or use that violates the destination platform's terms, telecom rules, or anti-fraud requirements.

PAYSTACK SECRET KEY
Keep it only in the server environment. If it is exposed, rotate it immediately in the Paystack Dashboard.
