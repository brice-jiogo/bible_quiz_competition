import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import Stripe from 'stripe';
import cors from 'cors';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

// Load env vars
dotenv.config();

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

const stripe = stripeSecretKey ? new Stripe(stripeSecretKey, {
  apiVersion: '2025-02-24.acacia' as any,
}) : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use raw body for Stripe webhook
  app.post(
    '/api/stripe/webhook',
    express.raw({ type: 'application/json' }),
    async (req, res) => {
      if (!stripe || !stripeWebhookSecret) {
        return res.status(500).send('Stripe is not configured');
      }

      const sig = req.headers['stripe-signature'];

      if (!sig) {
        return res.status(400).send('Missing Stripe signature');
      }

      let event: Stripe.Event;

      try {
        event = stripe.webhooks.constructEvent(req.body, sig, stripeWebhookSecret);
      } catch (err: any) {
        console.error(`Webhook Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
      }

      // Handle the event
      switch (event.type) {
        case 'checkout.session.completed':
          const session = event.data.object as Stripe.Checkout.Session;
          // Fulfill the purchase...
          // In a real app, you would use Firebase Admin SDK to update Firestore
          // based on session.client_reference_id or session.metadata
          console.log('Checkout session completed!', session);
          break;
        default:
          console.log(`Unhandled event type ${event.type}`);
      }

      res.send();
    }
  );

  // Use JSON parsing for other routes
  app.use(express.json());
  app.use(cors());

  // API to create a checkout session
  app.post('/api/stripe/create-checkout-session', async (req, res) => {
    if (!stripe) {
      return res.status(500).json({ error: 'Stripe is not configured on the server.' });
    }

    try {
      const { items, successUrl, cancelUrl, clientReferenceId, metadata } = req.body;

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: items,
        mode: 'payment',
        success_url: successUrl,
        cancel_url: cancelUrl,
        client_reference_id: clientReferenceId,
        metadata: metadata,
      });

      res.json({ id: session.id, url: session.url });
    } catch (error: any) {
      console.error('Error creating checkout session:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Notification email — réclamation de récompense
  app.post('/api/notify/reward-claim', async (req, res) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpSecure = process.env.SMTP_SECURE === 'true';
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASSWORD;

    if (!adminEmail || !smtpHost || !smtpUser || !smtpPass) {
      console.warn('SMTP not configured, skipping email notification.');
      return res.json({ ok: true, warn: 'SMTP not configured' });
    }

    const {
      type,           // 'competition' | 'jackpot'
      playerName,
      playerUid,
      competitionTitle,
      periodKey,
      amount,
      rewardItem,
      method,
      fields,
    } = req.body;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: { user: smtpUser, pass: smtpPass },
    });

    const isJackpot = type === 'jackpot';
    const subject = isJackpot
      ? `[Bible Quiz] Demande de virement Cagnotte Spéciale — ${periodKey}`
      : `[Bible Quiz] Demande de récompense — ${competitionTitle || 'Compétition'}`;

    const fieldsHtml = fields
      ? Object.entries(fields as Record<string, string>)
          .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#888;">${k}</td><td style="padding:4px 0;font-weight:bold;color:#eee;">${v}</td></tr>`)
          .join('')
      : '';

    const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"></head>
<body style="background:#0A0910;color:#eee;font-family:sans-serif;padding:32px;">
  <div style="max-width:600px;margin:0 auto;background:#12142E;border-radius:16px;padding:32px;border:1px solid rgba(255,255,255,0.1);">
    <h1 style="color:#a78bfa;margin-top:0;">📩 Nouvelle demande de ${isJackpot ? 'virement Cagnotte Spéciale' : 'récompense'}</h1>

    <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
      <tr><td style="padding:4px 12px 4px 0;color:#888;">Joueur</td><td style="font-weight:bold;color:#eee;">${playerName || 'Inconnu'}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#888;">UID Firebase</td><td style="font-family:monospace;color:#c4b5fd;">${playerUid || '—'}</td></tr>
      ${isJackpot
        ? `<tr><td style="padding:4px 12px 4px 0;color:#888;">Période</td><td style="color:#eee;">${periodKey || '—'}</td></tr>`
        : `<tr><td style="padding:4px 12px 4px 0;color:#888;">Compétition</td><td style="color:#eee;">${competitionTitle || '—'}</td></tr>`
      }
      ${amount ? `<tr><td style="padding:4px 12px 4px 0;color:#888;">Montant</td><td style="font-weight:bold;color:#fbbf24;">$${Number(amount).toLocaleString('fr-FR')}</td></tr>` : ''}
      ${rewardItem ? `<tr><td style="padding:4px 12px 4px 0;color:#888;">Lot physique</td><td style="color:#eee;">${rewardItem}</td></tr>` : ''}
      <tr><td style="padding:4px 12px 4px 0;color:#888;">Méthode</td><td style="color:#eee;">${method || '—'}</td></tr>
    </table>

    ${fieldsHtml ? `
    <h3 style="color:#a78bfa;border-top:1px solid rgba(255,255,255,0.1);padding-top:16px;">Informations de paiement</h3>
    <table style="width:100%;border-collapse:collapse;">
      ${fieldsHtml}
    </table>` : ''}

    <p style="margin-top:24px;font-size:12px;color:#555;">
      Cette notification a été générée automatiquement par Bible Quiz Competition.<br>
      Veuillez traiter cette demande dans les meilleurs délais.
    </p>
  </div>
</body>
</html>`;

    try {
      await transporter.sendMail({
        from: `"Bible Quiz Competition" <${smtpUser}>`,
        to: adminEmail,
        subject,
        html,
      });
      console.log(`[Email] Notification envoyée à ${adminEmail} — ${subject}`);
      res.json({ ok: true });
    } catch (err: any) {
      console.error('[Email] Erreur envoi:', err.message);
      // On ne bloque pas le client si l'email échoue
      res.json({ ok: false, error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
