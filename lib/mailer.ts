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
    from: process.env.MAIL_FROM ?? '"MangasRem" <noreply@localhost>',
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
  });
}

/*──────────────────────────────────────────────
  Plantillas de correo (tema blanco MangasRem)
  ─────────────────────────────────────────────*/

const APP_NAME = "MangasRem";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

const SPANISH_MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function formatDateSpanish(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getDate();
  const month = SPANISH_MONTHS[d.getMonth()];
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day} de ${month} de ${year}, ${hours}:${minutes}`;
}

function whitePage(body: string, code?: string): string {
  return `
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${APP_NAME}</title>
</head>
<body style="margin:0;padding:0;background:#f5f7fa;color:#111827;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fa;padding:24px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" max-width="600" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <tr>
            <td align="center" style="background:#f5f7fa;padding:24px;border-bottom:1px solid #e5e7eb;">
              <div style="font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#111827;">MangasRem</div>
              <div style="font-size:12px;color:#4b5563;text-transform:uppercase;letter-spacing:1px;margin-top:4px;">Catálogo de manga y manhwa</div>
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
              <p style="font-size:11px;color:#4b5563;line-height:1.5;">
                Si no solicitaste este correo, ignóralo. MangasRem nunca te pedirá tu contraseña por correo.<br>
                © ${new Date().getFullYear()} MangasRem. Todos los derechos reservados.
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
  return `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;">
  <tr>
    <td align="center" style="background:#f5f7fa;border:1px solid #e5e7eb;border-radius:12px;padding:24px;">
      <div style="font-size:12px;color:#4b5563;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">Código de verificación</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#111827;font-family:'Courier New',monospace;">${code}</div>
      <div style="font-size:12px;color:#4b5563;margin-top:12px;">Expira en 10 minutos</div>
    </td>
  </tr>
</table>`;
}

function button(text: string, url: string): string {
  return `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;">
  <tr>
    <td align="center">
      <a href="${url}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:700;font-size:15px;">${text}</a>
    </td>
  </tr>
</table>`;
}

/**
 * Envía código de verificación de registro (EMAIL_VERIFY).
 * Plantilla diferenciada: verificación de nueva cuenta.
 */
async function sendRegistrationCodeEmail(to: string, code: string): Promise<void> {
  const subject = `Código de verificación: ${code} | MangasRem`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Hola, gracias por registrarte en <b>MangasRem</b>.<br>
  Usa el siguiente código para verificar tu correo y activar tu cuenta.
</div>`;
  const text = `Código de verificación: ${code} | MangasRem\n\nHola, gracias por registrarte en MangasRem.\nTu código de verificación es: ${code}\nExpira en 10 minutos.\nSi no solicitaste este registro, ignora este correo.`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body, code),
  });
}

/**
 * Envía código de restablecimiento de contraseña (PASSWORD_RESET).
 * Plantilla diferenciada: recuperación de contraseña.
 */
async function sendPasswordResetCodeEmail(to: string, code: string): Promise<void> {
  const subject = `Código de verificación: ${code} | MangasRem`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Recibiste esta solicitud porque se pidió restablecer la contraseña de tu cuenta en <b>MangasRem</b>.<br>
  Usa el siguiente código para crear una contraseña nueva.
</div>`;
  const text = `Código de verificación: ${code} | MangasRem\n\nRecibiste esta solicitud porque se pidió restablecer la contraseña de tu cuenta en MangasRem.\nTu código es: ${code}\nExpira en 10 minutos.\nSi no solicitaste este cambio, ignora este correo.`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body, code),
  });
}

/**
 * Envía token de cambio de correo al correo NUEVO (confirmación).
 * Plantilla diferenciada: confirmación de cambio de email.
 */
async function sendEmailChangeConfirmEmail(to: string, otp: string, fromEmail: string): Promise<void> {
  const subject = `Código de verificación: ${otp} | MangasRem`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Solicitaste cambiar el correo de tu cuenta en <b>MangasRem</b>.<br>
  El correo de origen es <b>${fromEmail}</b> y el nuevo correo de destino es este.<br>
  Usa el siguiente código para confirmar el cambio:
</div>`;
  const text = `Código de verificación: ${otp} | MangasRem\n\nSolicitaste cambiar el correo de tu cuenta en MangasRem.\nCorreo de origen: ${fromEmail}\nTu código de confirmación es: ${otp}\nExpira en 10 minutos.\nSi no solicitaste este cambio, ignora este correo y revisa la seguridad de tu cuenta.`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body, otp),
  });
}

/**
 * Envía notificación al correo ANTERIOR de que se solicitó un cambio.
 * Plantilla diferenciada: aviso de seguridad al correo anterior.
 */
async function sendEmailChangeNotifyOldEmail(to: string, newEmail: string): Promise<void> {
  const subject = `Solicitud de cambio de correo en MangasRem`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Se recibió una solicitud para cambiar el correo electrónico de tu cuenta en <b>MangasRem</b>.<br>
  El nuevo correo solicitado es <b>${newEmail}</b>.<br>
  Si no fuiste tú, ignora este correo pero te recomendamos revisar la seguridad de tu cuenta inmediatamente.
</div>`;
  const text = `Solicitud de cambio de correo en MangasRem\n\nSe recibió una solicitud para cambiar el correo electrónico de tu cuenta en MangasRem.\nNuevo correo solicitado: ${newEmail}\nSi no fuiste tú, ignora este correo pero te recomendamos revisar la seguridad de tu cuenta inmediatamente.`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body),
  });
}

/**
 * Envía confirmación de cambio de contraseña.
 * Plantilla diferenciada: aviso de seguridad por cambio de password.
 */
async function sendPasswordChangeConfirmEmail(to: string): Promise<void> {
  const subject = `Tu contraseña se actualizó en MangasRem`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Tu contraseña en <b>MangasRem</b> se ha actualizado correctamente.<br>
  Si no realizaste este cambio, accede a la configuración de tu cuenta y revisa tus sesiones activas inmediatamente.
</div>`;
  const text = `Tu contraseña en MangasRem se ha actualizado correctamente.\nSi no realizaste este cambio, accede a la configuración de tu cuenta y revisa tus sesiones activas inmediatamente.`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body),
  });
}

/**
 * Envía alerta de nuevo dispositivo/sesión iniciada.
 * Plantilla diferenciada: aviso de seguridad por nuevo inicio de sesión.
 */
async function sendNewDeviceAlertEmail({
  to,
  userAgent,
  ipAddress,
  occurredAt,
  settingsUrl,
}: {
  to: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  occurredAt: string;
  settingsUrl: string;
}): Promise<void> {
  const formattedDate = formatDateSpanish(occurredAt);
  const subject = `Nuevo inicio de sesión en MangasRem`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Se detectó un nuevo inicio de sesión en tu cuenta de <b>MangasRem</b>.<br>
  <br>
  <b>Fecha y hora:</b> ${formattedDate}<br>
  <b>Dispositivo / navegador:</b> ${userAgent ?? "No disponible"}<br>
  <b>Dirección IP aproximada:</b> ${ipAddress ?? "No disponible"}<br>
  <br>
  Si no fuiste tú, te recomendamos revisar y gestionar tus sesiones activas desde la configuración de cuenta.
</div>`;
  const text = `Nuevo inicio de sesión en MangasRem\n\nSe detectó un nuevo inicio de sesión en tu cuenta de MangasRem.\n\nFecha y hora: ${formattedDate}\nDispositivo / navegador: ${userAgent ?? "No disponible"}\nDirección IP aproximada: ${ipAddress ?? "No disponible"}\n\nSi no fuiste tú, revisa y gestiona tus sesiones activas desde la configuración de cuenta.\n\nGestionar dispositivos: ${settingsUrl}`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body) + button("Revisar sesiones activas", settingsUrl),
  });
}

/**
 * Envía recordatorio de cuenta (EMAIL_VERIFY reenvío o recordatorio).
 */
async function sendAccountReminderEmail(to: string, username: string): Promise<void> {
  const subject = `Tu cuenta en MangasRem está lista`;
  const body = `
<div style="font-size:15px;line-height:1.6;color:#111827;">
  Hola <b>${username}</b>, tu cuenta en <b>MangasRem</b> está activa y lista para usar.<br>
  Inicia sesión para explorar tu catálogo de manga y manhwa.
</div>`;
  const loginUrl = `${APP_URL}/login`;
  const text = `Tu cuenta en MangasRem está lista\n\nHola ${username}, tu cuenta en MangasRem está activa. Inicia sesión en ${loginUrl}.`;
  await sendMail({
    to,
    subject,
    text,
    html: whitePage(body) + button("Iniciar sesión", loginUrl),
  });
}

/**
 * Exporta todas las funciones de plantilla para uso externo.
 */
export {
  sendRegistrationCodeEmail,
  sendPasswordResetCodeEmail,
  sendEmailChangeConfirmEmail,
  sendEmailChangeNotifyOldEmail,
  sendPasswordChangeConfirmEmail,
  sendNewDeviceAlertEmail,
  sendAccountReminderEmail,
};
