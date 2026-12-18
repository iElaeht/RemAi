import dotenv from "dotenv";
dotenv.config();

import nodemailer from "nodemailer";

const DEV_PREFIX = "[MAILER_DEV_FALLBACK]";

interface MailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

function buildTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? "465");
  const secure = process.env.SMTP_SECURE === "true";
  const user = process.env.SMTP_USER;
  const pass = (process.env.SMTP_PASS ?? "").replace(/\s+/g, "");

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Faltan credenciales SMTP en producción (SMTP_HOST, SMTP_USER, SMTP_PASS)");
    }
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    ...(process.env.NODE_ENV === "development" && { tls: { rejectUnauthorized: false } }),
  });
}

export async function sendMail(opts: MailOptions): Promise<void> {
  const transport = buildTransport();

  if (!transport) {
    console.log(`${DEV_PREFIX} To: ${opts.to}`);
    console.log(`${DEV_PREFIX} Subject: ${opts.subject}`);
    console.log(`${DEV_PREFIX} Body:\n${opts.text}`);
    return;
  }

  await transport.sendMail({
    from: process.env.MAIL_FROM ?? '"RemAi" <noreply@localhost>',
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
  });
}

/*──────────────────────────────────────────────
  Plantillas de correo (estilo oscuro RemAi)
  ─────────────────────────────────────────────*/

const APP_NAME = "RemAi";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function darkPage(body: string, code?: string): string {
  return `
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${APP_NAME}</title>
</head>
<body style="margin:0;padding:0;background:#0b1120;color:#e5e7eb;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b1120;padding:24px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" max-width="600" cellspacing="0" cellpadding="0" style="background:#111827;border:1px solid #1f2937;border-radius:16px;overflow:hidden;">
          <tr>
            <td align="center" style="background:#1f2937;padding:24px;">
              <div style="font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">${APP_NAME}</div>
              <div style="font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;margin-top:4px;">Catálogo de manga y manhwa</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 24px;">
              ${body}
              ${code ? otpBox(code) : ""}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:20px;">
              <p style="font-size:11px;color:#6b7280;line-height:1.5;">
                Si no solicitaste este correo, ignóralo. ${APP_NAME} nunca te pedirá tu contraseña por correo.<br>
                © ${new Date().getFullYear()} ${APP_NAME}. Todos los derechos reservados.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function otpBox(code: string): string {
  const spaced = code.split("").join(" ");
  return `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;">
  <tr>
    <td align="center" style="background:#0b1120;border:2px dashed #3b82f6;border-radius:12px;padding:24px;">
      <div style="font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">Código de verificación</div>
      <div style="font-size:32px;font-weight:900;letter-spacing:8px;color:#ffffff;font-family:'Courier New',monospace;">${spaced}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:12px;">Expira en 10 minutos</div>
    </td>
  </tr>
</table>`;
}

function button(text: string, url: string): string {
  return `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;">
  <tr>
    <td align="center">
      <a href="${url}" style="display:inline-block;background:#3b82f6;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:700;font-size:15px;">${text}</a>
    </td>
  </tr>
</table>`;
}

/**
 * Envía código de verificación de registro (EMAIL_VERIFY).
 */
export async function sendRegistrationCodeEmail(to: string, code: string): Promise<void> {
  const subject = `Tu código de verificación en ${APP_NAME}`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#d1d5db;">
  Hola, gracias por registrarte en <b>${APP_NAME}</b>.<br>
  Usa el siguiente código para verificar tu correo y activar tu cuenta:
</div>`;
  const text = `Hola, gracias por registrarte en ${APP_NAME}.\nTu código de verificación es: ${code}\nExpira en 10 minutos.\nSi no solicitaste este registro, ignora este correo.`;
  await sendMail({
    to,
    subject,
    text,
    html: darkPage(body, code),
  });
}

/**
 * Envía código de restablecimiento de contraseña (PASSWORD_RESET).
 */
export async function sendPasswordResetCodeEmail(to: string, code: string): Promise<void> {
  const subject = `Restablece tu contraseña en ${APP_NAME}`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#d1d5db;">
  Recibiste esta solicitud porque se pidió restablecer la contraseña de tu cuenta en <b>${APP_NAME}</b>.<br>
  Usa el siguiente código para crear una contraseña nueva:
</div>`;
  const text = `Recibiste esta solicitud porque se pidió restablecer la contraseña de tu cuenta en ${APP_NAME}.\nTu código es: ${code}\nExpira en 10 minutos.\nSi no solicitaste este cambio, ignora este correo.`;
  await sendMail({
    to,
    subject,
    text,
    html: darkPage(body, code),
  });
}

/**
 * Envía recordatorio de cuenta (EMAIL_VERIFY reenvío o recordatorio).
 */
export async function sendAccountReminderEmail(to: string, username: string): Promise<void> {
  const subject = `Tu cuenta en ${APP_NAME} está lista`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#d1d5db;">
  Hola <b>${username}</b>, tu cuenta en <b>${APP_NAME}</b> está activa y lista para usar.<br>
  Inicia sesión para explorar tu catálogo de manga y manhwa.
</div>`;
  const loginUrl = `${APP_URL}/login`;
  const text = `Hola ${username}, tu cuenta en ${APP_NAME} está activa. Inicia sesión en ${loginUrl}.`;
  await sendMail({
    to,
    subject,
    text,
    html: darkPage(body) + button("Iniciar sesión", loginUrl),
  });
}
