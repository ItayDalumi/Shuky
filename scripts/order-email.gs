// Shuky: "new order" email to the baker.
//
// A Google Apps Script web app. The Supabase database posts every new order here (see
// supabase/migrations/20261216090000_order_email.sql), and this script emails the baker from your
// Gmail. Free, about 100 emails a day on a personal Google account.
//
// Setup is in README.md → "Email the baker on new orders". In short: paste this file at
// script.google.com, replace SECRET below with a long random value, then Deploy → New deployment →
// Web app (Execute as: Me, Who has access: Anyone).

const SECRET = 'PASTE-THE-SAME-SECRET-YOU-PUT-IN-SUPABASE';
const SITE_URL = 'https://shuky.itaydalumi4.workers.dev';

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply('bad request');
  }
  if (!data || data.secret !== SECRET || SECRET.indexOf('PASTE-') === 0) return reply('forbidden');
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(data.to || ''))) return reply('bad recipient');

  const items = Array.isArray(data.items) ? data.items.slice(0, 20) : [];
  const buyer = clean(data.buyerName, 40);
  const when = 'יום ' + clean(data.pickupDay, 10) + ' ' + clean(data.pickupDate, 5) + ' בשעה ' + clean(data.pickupTime, 5);
  const subject = 'הזמנה חדשה מ' + buyer + ' · ' + when;

  const rows = items.map(function (i) {
    return '<tr>' +
      '<td style="padding:6px 0;font-weight:bold;white-space:nowrap">' + num(i.quantity) + ' ×</td>' +
      '<td style="padding:6px 8px">' + esc(clean(i.title, 80)) + (i.unit ? ' <span style="color:#716153">(' + esc(clean(i.unit, 40)) + ')</span>' : '') + '</td>' +
      '<td style="padding:6px 0;text-align:left;white-space:nowrap">₪' + num(i.price * i.quantity) + '</td>' +
      '</tr>';
  }).join('');

  const phone = clean(data.buyerPhone, 20);
  const waPhone = '972' + phone.replace(/\D/g, '').replace(/^0/, '');
  const note = data.note ? '<p style="background:#F6E0D0;border-radius:10px;padding:10px 12px;margin:12px 0">״' + esc(clean(data.note, 300)) + '״</p>' : '';

  const html =
    '<div dir="rtl" style="font-family:Arial,Helvetica,sans-serif;background:#F8F0E3;padding:20px;color:#2B2118">' +
    '<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #EADBC4;border-radius:16px;padding:20px">' +
    '<p style="margin:0 0 4px;color:#B8571F;font-weight:bold">שוקי</p>' +
    '<h2 style="margin:0 0 4px">הזמנה חדשה מ' + esc(buyer) + '</h2>' +
    '<p style="margin:0 0 14px;color:#716153">איסוף: ' + esc(when) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;border-top:1px solid #EADBC4;border-bottom:1px solid #EADBC4">' + rows + '</table>' +
    '<p style="margin:10px 0;font-weight:bold">סה״כ ₪' + num(data.total) + ' <span style="font-weight:normal;color:#716153">(עוד לא שולם)</span></p>' +
    note +
    '<p style="margin:12px 0">טלפון: <a href="tel:' + esc(phone) + '" style="color:#8A3F14">' + esc(phone) + '</a>' +
    ' · <a href="https://wa.me/' + esc(waPhone) + '" style="color:#8A3F14">וואטסאפ</a></p>' +
    '<p style="margin:18px 0 0"><a href="' + SITE_URL + '/orders" style="display:inline-block;background:#B8571F;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:12px">לכל ההזמנות</a></p>' +
    '</div>' +
    '<p style="max-width:480px;margin:12px auto 0;font-size:12px;color:#716153">קיבלת את המייל כי הפעלת התראות על הזמנות חדשות. אפשר לכבות בשוקי ← הגדרות ← הזמנות חדשות.</p>' +
    '</div>';

  MailApp.sendEmail({ to: data.to, subject: subject, htmlBody: html, name: 'שוקי' });
  return reply('ok');
}

function reply(text) {
  return ContentService.createTextOutput(text);
}

function clean(value, max) {
  return String(value == null ? '' : value).replace(/[\r\n]+/g, ' ').trim().slice(0, max);
}

function num(value) {
  const n = Number(value);
  return isFinite(n) ? String(Math.round(n)) : '0';
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Run this once from the editor (select "testEmail" → Run) to grant Gmail permission and see a sample.
function testEmail() {
  const me = Session.getActiveUser().getEmail();
  doPost({ postData: { contents: JSON.stringify({
    secret: SECRET, to: me, bakerName: 'בדיקה', buyerName: 'נועה כהן', buyerPhone: '052-765-4321',
    pickupDay: 'שישי', pickupDate: '18/12', pickupTime: '10:00', note: 'ליום הולדת',
    total: 135, items: [{ title: 'עוגת שמרים שוקולד', unit: 'עוגה שלמה', quantity: 3, price: 45 }],
  }) } });
}
