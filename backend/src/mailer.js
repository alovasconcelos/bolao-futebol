const path = require('node:path');
const dotenv = require('dotenv');
const nodemailer = require('nodemailer');

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const DESTINATARIO_PADRAO = process.env.MAIL_TO || 'alovasconcelos@gmail.com';

let transporter;

function getMailConfig() {
  const scheme = (process.env.MAIL_SCHEME || 'smtps').toLowerCase();
  const port = Number(process.env.MAIL_PORT || 465);

  return {
    host: process.env.MAIL_HOST,
    port,
    secure: scheme === 'smtps' || port === 465,
    user: process.env.MAIL_USERNAME,
    password: process.env.MAIL_PASSWORD,
    fromAddress: process.env.MAIL_FROM_ADDRESS || process.env.MAIL_USERNAME,
    fromName: process.env.MAIL_FROM_NAME || 'Bolao',
  };
}

function isMailConfigured() {
  const config = getMailConfig();
  return Boolean(config.host && config.port && config.user && config.password && config.fromAddress);
}

function getTransporter() {
  if (!transporter) {
    const config = getMailConfig();
    transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: { user: config.user, pass: config.password },
    });
  }

  return transporter;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatarData(data) {
  if (typeof data !== 'string' || data.length < 10) {
    return data || '';
  }

  const [ano, mes, dia] = data.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarHora(hora) {
  return typeof hora === 'string' ? hora.slice(0, 5) : String(hora || '');
}

async function enviarEmail({ para, assunto, texto, html }) {
  if (!isMailConfigured()) {
    console.warn('[mailer] Configuracao de e-mail ausente; envio ignorado.');
    return { enviado: false, motivo: 'nao-configurado' };
  }

  const config = getMailConfig();
  const info = await getTransporter().sendMail({
    from: `"${config.fromName}" <${config.fromAddress}>`,
    to: para || DESTINATARIO_PADRAO,
    subject: assunto,
    text: texto,
    html,
  });

  return { enviado: true, messageId: info.messageId };
}

async function notificarPartidaCadastrada(partida) {
  const data = formatarData(partida.data);
  const hora = formatarHora(partida.hora);
  const confronto = `${partida.mandante} x ${partida.visitante}`;

  const texto = [
    'Uma nova partida foi cadastrada no bolao.',
    '',
    `Confronto: ${confronto}`,
    `Data: ${data}`,
    `Hora: ${hora}`,
    `Identificador: #${partida.id}`,
  ].join('\n');

  const html = `
    <h2>Nova partida cadastrada</h2>
    <p>Uma nova partida foi cadastrada no bolao.</p>
    <ul>
      <li><strong>Confronto:</strong> ${escapeHtml(confronto)}</li>
      <li><strong>Data:</strong> ${escapeHtml(data)}</li>
      <li><strong>Hora:</strong> ${escapeHtml(hora)}</li>
      <li><strong>Identificador:</strong> #${escapeHtml(partida.id)}</li>
    </ul>
  `;

  return enviarEmail({
    assunto: `Nova partida cadastrada: ${confronto}`,
    texto,
    html,
  });
}

module.exports = {
  enviarEmail,
  isMailConfigured,
  notificarPartidaCadastrada,
};
