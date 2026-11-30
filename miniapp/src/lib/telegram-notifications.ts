export async function sendTaskDeadlineNotification(
  chatId: number,
  taskTitle: string,
  dueDate: string
) {
  const message = `⏰ <b>Напоминание о задаче</b>\n\n📋 ${taskTitle}\n⏳ Срок: ${dueDate}\n\nНе забудьте выполнить задачу вовремя!`;

  return fetch('/api/telegram/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, message }),
  });
}

export async function sendFileUploadNotification(
  chatId: number,
  fileName: string,
  campaignTitle: string
) {
  const message = `📁 <b>Новый файл загружен</b>\n\n📄 ${fileName}\n📂 Кампания: ${campaignTitle}\n\nПроверьте новый файл в приложении.`;

  return fetch('/api/telegram/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, message }),
  });
}

export async function sendTaskAssignedNotification(
  chatId: number,
  taskTitle: string,
  assignedBy: string
) {
  const message = `✅ <b>Вам назначена новая задача</b>\n\n📋 ${taskTitle}\n👤 Назначил: ${assignedBy}\n\nОткройте приложение для подробностей.`;

  return fetch('/api/telegram/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, message }),
  });
}

export async function sendRoleChangeNotification(
  chatId: number,
  newRole: string,
  changedBy: string
) {
  const message = `🔐 <b>Изменение роли</b>\n\n👤 Ваша роль изменена на: ${newRole}\n🔧 Изменил: ${changedBy}\n\nВаши права доступа обновлены.`;

  return fetch('/api/telegram/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, message }),
  });
}

export async function sendCampaignUpdateNotification(
  chatId: number,
  campaignTitle: string,
  updateType: string
) {
  const message = `📢 <b>Обновление кампании</b>\n\n📂 ${campaignTitle}\n🔄 ${updateType}\n\nПроверьте изменения в приложении.`;

  return fetch('/api/telegram/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, message }),
  });
}
