// AILISI — 询盘后端：接收表单 -> 通知邮箱 + 客户回执（含中文译文）
// 依赖 nodemailer；未配置 SMTP 时降级为日志模式，前端仍显示提交成功。
const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, msg: 'method_not_allowed' }); return;
  }

  let b = {};
  try { b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {}); }
  catch (e) { b = {}; }

  const name    = String(b.name    || '').trim().slice(0, 120);
  const email   = String(b.email   || '').trim().slice(0, 160);
  const company = String(b.company || '').trim().slice(0, 120);
  const country = String(b.country || '').trim().slice(0, 80);
  const message = String(b.message || '').trim().slice(0, 4000);
  const zh      = String(b.zh      || '').trim().slice(0, 6000);

  if (!name || !email || !message) {
    res.status(400).json({ ok: false, msg: 'missing_required' }); return;
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    res.status(400).json({ ok: false, msg: 'invalid_email' }); return;
  }

  const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  if ((message.match(EMAIL_RE) || []).length > 3) {
    res.status(400).json({ ok: false, msg: 'suspected_spam' }); return;
  }

  const host   = process.env.SMTP_HOST;
  const port   = Number(process.env.SMTP_PORT || 465);
  const secure = (process.env.SMTP_SECURE || 'true') === 'true';
  const user   = process.env.SMTP_USER;
  const pass   = process.env.SMTP_PASS;
  const notify = process.env.NOTIFY_EMAIL || 'ailisi-2007@163.com';
  const fromName = process.env.FROM_NAME || 'AILISI';

  const ts = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
  const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0].trim()
             || req.socket?.remoteAddress || 'unknown').slice(0, 64);
  const record = { name, email, company, country, message, zh, ts, ip };

  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const row = (k, v) => `<tr><td style="padding:8px 12px;border:1px solid #e3ded2;background:#f7f5f0;font-weight:600;white-space:nowrap">${esc(k)}</td><td style="padding:8px 12px;border:1px solid #e3ded2">${esc(v)}</td></tr>`;

  const notifyHtml = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#142e26;line-height:1.7">
    <h2 style="margin:0 0 14px;color:#173a2a">新询盘 · AILISI 官网</h2>
    <table style="border-collapse:collapse;font-size:14px;width:100%">
      ${row('姓名', name)}${row('邮箱', email)}${row('公司', company || '-')}
      ${row('国家', country || '-')}${row('时间', ts)}${row('IP', ip)}
    </table>
    <h3 style="margin:22px 0 8px;color:#173a2a;font-size:17px">客户留言 · 中文</h3>
    <div style="padding:16px;border:1px solid #c9d6cd;background:#f4f9f5;white-space:pre-wrap;font-size:15px;line-height:1.75">${esc(zh || '（自动翻译暂不可用，请看下方的英文原文）')}</div>
    <details style="margin-top:16px">
      <summary style="cursor:pointer;color:#6b6a63;font-size:13px">查看英文原文（给翻译/回复用）</summary>
      <div style="padding:14px;border:1px solid #e3ded2;background:#fff;white-space:pre-wrap;margin-top:8px;font-size:13px">${esc(message)}</div>
    </details>
    <p style="margin:18px 0 0;color:#6b6a63;font-size:12px">请直接回复客户邮箱。中文译文由系统自动生成，仅供快速阅读，准确含义以英文原文为准。</p>
  </div>`;

  const clientHtml = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;color:#142e26;line-height:1.7">
    <div style="background:#173a2a;color:#fff;padding:24px 28px;border-radius:10px 10px 0 0">
      <div style="font-size:12px;letter-spacing:2px;opacity:.8">AILISI · JINHUA AILISI WINDOW BLIND CO., LTD.</div>
      <div style="font-size:20px;font-weight:700;margin-top:6px">We received your enquiry</div>
    </div>
    <div style="background:#fff;padding:26px 28px;border:1px solid #e3ded2;border-top:0;border-radius:0 0 10px 10px">
      <p style="margin:0 0 14px">Dear ${esc(name)},</p>
      <p style="margin:0 0 14px">Thank you for your enquiry about our clear PVC outdoor blinds and zip systems. We have received your message and will reply within one working day.</p>
      <p style="margin:0 0 14px;color:#5d5d5d">Your message: ${esc(message.slice(0, 300))}${message.length > 300 ? '…' : ''}</p>
      <p style="margin:0;color:#5d5d5d;font-size:13px">If anything is missing (opening width, drop, quantity or destination port), please reply to this email and let us know.</p>
      <p style="margin:20px 0 0;color:#173a2a">— AILISI team<br>Jinhua, Zhejiang, China</p>
    </div>
  </div>`;

  if (!host || !user || !pass) {
    console.log('[AILISI-ENQUIRY] 降级模式（SMTP未配置）:', JSON.stringify(record));
    res.status(200).json({ ok: true, mock: true });
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host, port, secure,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
    await transporter.sendMail({
      from: `"${fromName}" <${user}>`,
      to: notify,
      replyTo: email,
      subject: `[AILISI 询盘] ${name}${company ? ' · ' + company : ''}`,
      html: notifyHtml
    });
    await transporter.sendMail({
      from: `"${fromName}" <${user}>`,
      to: email,
      replyTo: notify,
      subject: 'We received your enquiry · AILISI',
      html: clientHtml
    });
    console.log('[AILISI-ENQUIRY] 已发送:', JSON.stringify(record));
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[AILISI-ENQUIRY] 邮件失败:', e.message, JSON.stringify(record));
    res.status(200).json({ ok: true, emailFailed: true });
  }
};
