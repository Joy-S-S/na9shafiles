const BOT_TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN;
const CHAT_ID = import.meta.env.VITE_TELEGRAM_CHAT_ID;

/**
 * Sends a text message to the Telegram bot.
 */
export async function sendTelegramMessage(text) {
  if (!CHAT_ID) return;
  try {
    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: text,
        parse_mode: 'HTML'
      })
    });
    return await response.json();
  } catch (err) {
    console.error('Telegram notification error:', err);
  }
}

/**
 * Sends a photo (Base64 or URL) to the Telegram bot.
 */
export async function sendTelegramPhoto(base64Image, caption) {
  if (!CHAT_ID || !base64Image) return;
  try {
    // If it's a data URL, convert to Blob
    let body;
    if (base64Image.startsWith('data:')) {
      const parts = base64Image.split(',');
      const byteString = atob(parts[1]);
      const mimeString = parts[0].split(':')[1].split(';')[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([ab], { type: mimeString });
      
      const formData = new FormData();
      formData.append('chat_id', CHAT_ID);
      formData.append('photo', blob, 'screenshot.jpg');
      formData.append('caption', caption);
      formData.append('parse_mode', 'HTML');
      body = formData;
    } else {
      body = JSON.stringify({
        chat_id: CHAT_ID,
        photo: base64Image,
        caption: caption,
        parse_mode: 'HTML'
      });
    }

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      body: body,
      headers: base64Image.startsWith('data:') ? {} : { 'Content-Type': 'application/json' }
    });
    return await res.json();
  } catch (err) {
    console.error('Telegram photo error:', err);
  }
}
/**
 * Escapes HTML special characters for Telegram HTML mode.
 */
export function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
