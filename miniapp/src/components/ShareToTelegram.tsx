'use client';

import { Share2 } from 'lucide-react';
import { useState } from 'react';
import {
  getTelegramWebApp,
  openTelegramLink,
  showPopup,
  showAlert,
  hapticFeedback,
  hapticSelection,
  switchInlineQuery,
} from '@/lib/telegram-auth';

interface ShareToTelegramProps {
  type: 'file' | 'campaign' | 'task';
  title: string;
  url?: string;
  description?: string;
  className?: string;
}

function buildMessage(
  type: 'file' | 'campaign' | 'task',
  title: string,
  url?: string,
  description?: string
): string {
  let msg = '';
  if (type === 'file') {
    msg = `📄 ${title}`;
    if (description) msg += `\n${description}`;
    if (url) msg += `\n\n🔗 ${url}`;
  } else if (type === 'campaign') {
    msg = `📂 Кампания: ${title}`;
    if (description) msg += `\n${description}`;
    if (url) msg += `\n\n🔗 ${url}`;
  } else {
    msg = `✅ Задача: ${title}`;
    if (description) msg += `\n${description}`;
  }
  return msg;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function ShareToTelegram({
  type,
  title,
  url,
  description,
  className = '',
}: ShareToTelegramProps) {
  const [sharing, setSharing] = useState(false);

  const handleShare = async () => {
    if (sharing) return;
    hapticSelection();
    setSharing(true);

    try {
      const message = buildMessage(type, title, url, description);
      const webApp = getTelegramWebApp();

      if (webApp) {
        // ── In Telegram: show native popup with multiple share options ──
        const buttonId = await showPopup({
          title: 'Поделиться',
          message: `Выберите способ отправки:\n«${title.slice(0, 40)}${title.length > 40 ? '…' : ''}»`,
          buttons: [
            ...(url
              ? [{ id: 'share_url', type: 'default' as const, text: '📤 Поделиться ссылкой' }]
              : []),
            { id: 'send_message', type: 'default' as const, text: '✉️ Отправить в чат' },
            { id: 'copy', type: 'default' as const, text: '📋 Скопировать текст' },
            { id: 'cancel', type: 'cancel' as const },
          ],
        });

        if (buttonId === 'share_url' && url) {
          const encoded = encodeURIComponent(url);
          const textEncoded = encodeURIComponent(message);
          openTelegramLink(`https://t.me/share/url?url=${encoded}&text=${textEncoded}`);
          hapticFeedback('success');
        } else if (buttonId === 'send_message') {
          if (typeof webApp.switchInlineQuery === 'function') {
            // Let the user choose a chat to send the prepared message
            switchInlineQuery(message, ['users', 'groups', 'channels']);
          } else if (url) {
            const encoded = encodeURIComponent(url);
            const textEncoded = encodeURIComponent(message);
            openTelegramLink(`https://t.me/share/url?url=${encoded}&text=${textEncoded}`);
          } else {
            const copied = await copyText(message);
            await showAlert(
              copied
                ? 'Текст скопирован. Вставьте его в нужный чат.'
                : 'Не удалось подготовить сообщение для отправки.'
            );
          }
          hapticFeedback('medium');
        } else if (buttonId === 'copy') {
          const copied = await copyText(message);
          await showAlert(
            copied ? '✅ Текст скопирован в буфер обмена' : 'Не удалось скопировать текст'
          );
          hapticFeedback(copied ? 'success' : 'error');
        }
      } else {
        // ── Outside Telegram: Web Share API → clipboard fallback ──
        const shareData: ShareData = { title, text: message };
        if (url) shareData.url = url;

        if (typeof navigator.share === 'function') {
          try {
            await navigator.share(shareData);
            hapticFeedback('success');
          } catch (err: any) {
            if (err?.name !== 'AbortError') {
              const copied = await copyText(message);
              await showAlert(
                copied ? 'Текст скопирован в буфер обмена!' : 'Не удалось поделиться'
              );
            }
          }
        } else {
          const copied = await copyText(message);
          await showAlert(copied ? 'Текст скопирован в буфер обмена!' : 'Не удалось скопировать текст');
          hapticFeedback(copied ? 'success' : 'error');
        }
      }
    } catch (error) {
      console.error('Share error:', error);
      hapticFeedback('error');
    } finally {
      setSharing(false);
    }
  };

  return (
    <button
      onClick={handleShare}
      disabled={sharing}
      className={`flex items-center gap-2 ${className}`}
    >
      <Share2 size={16} className={sharing ? 'opacity-50' : ''} />
      {sharing ? 'Отправка...' : 'Поделиться'}
    </button>
  );
}
