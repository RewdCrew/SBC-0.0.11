import nodemailer from "nodemailer";
import { logger } from "./logger";

const GMAIL_USER = process.env.GMAIL_USER;
// Strip spaces — Google displays App Passwords as "xxxx xxxx xxxx xxxx" but they work without spaces
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");

if (GMAIL_USER && GMAIL_APP_PASSWORD) {
  logger.info({ user: GMAIL_USER }, "Gmail e-post konfigurerat");
  // Verify the connection on startup so we catch auth errors early
  const testTransport = nodemailer.createTransport({
    service: "gmail",
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
  });
  testTransport.verify().then(() => {
    logger.info("Gmail SMTP-anslutning verifierad");
  }).catch((err: unknown) => {
    logger.error({ err }, "Gmail SMTP-verifiering misslyckades — kontrollera GMAIL_USER och GMAIL_APP_PASSWORD");
  });
} else {
  logger.warn("GMAIL_USER eller GMAIL_APP_PASSWORD saknas — e-postnotiser inaktiverade");
}

function createTransport() {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return null;
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false, // STARTTLS — port 465 (SSL) times out on some cloud providers
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
  });
}

export async function sendBookingEmail(booking: {
  name: string;
  email: string;
  phone: string;
  eventType: string;
  eventDate: string;
  message?: string | null;
}): Promise<void> {
  const transport = createTransport();
  if (!transport) {
    logger.warn("sendBookingEmail: Gmail ej konfigurerat, hoppar över");
    return;
  }

  const subject = `Ny bokningsförfrågan: ${booking.name} — ${booking.eventType}`;
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #c0392b;">Ny bokningsförfrågan 📩</h2>
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 8px; font-weight: bold; width: 140px;">Namn</td>
          <td style="padding: 8px;">${booking.name}</td>
        </tr>
        <tr style="background: #f9f9f9;">
          <td style="padding: 8px; font-weight: bold;">E-post</td>
          <td style="padding: 8px;"><a href="mailto:${booking.email}">${booking.email}</a></td>
        </tr>
        <tr>
          <td style="padding: 8px; font-weight: bold;">Telefon</td>
          <td style="padding: 8px;">${booking.phone}</td>
        </tr>
        <tr style="background: #f9f9f9;">
          <td style="padding: 8px; font-weight: bold;">Typ av evenemang</td>
          <td style="padding: 8px;">${booking.eventType}</td>
        </tr>
        <tr>
          <td style="padding: 8px; font-weight: bold;">Datum</td>
          <td style="padding: 8px;">${booking.eventDate}</td>
        </tr>
        ${booking.message ? `
        <tr style="background: #f9f9f9;">
          <td style="padding: 8px; font-weight: bold; vertical-align: top;">Meddelande</td>
          <td style="padding: 8px;">${booking.message.replace(/\n/g, "<br>")}</td>
        </tr>` : ""}
      </table>
      <p style="margin-top: 24px;">
        <a href="https://swedishbeatbox.se/admin" style="background: #c0392b; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px;">
          Hantera i admin-dashboarden
        </a>
      </p>
    </div>
  `;

  try {
    await transport.sendMail({
      from: `"Swedish Beatbox Community" <${GMAIL_USER}>`,
      to: GMAIL_USER,
      subject,
      html,
    });
    logger.info({ to: GMAIL_USER, name: booking.name }, "Bokningsmail skickat");
  } catch (err) {
    logger.error({ err }, "sendBookingEmail: misslyckades att skicka mail");
  }
}
