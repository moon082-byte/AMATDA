// 텔레그램 처리: 웹훅 명령어, 버튼, API 호출 (일정 조회·추가·수정·삭제는 bot_flow.js·bot_buttons.js,
// 1분마다 알림 발송은 reminder_send.js)

import { handleScheduleButton } from './bot_buttons.js';
import { handleCommand, handleText } from './bot_flow.js';

import { ackReminder, codesForChat, pendingCount, takeState, unlinkCodes } from './db.js';
import { MESSAGES, parseCommand } from './logic.js';

export async function webhook(request, env) {
  if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await webhookSecret(env))) {
    return new Response('forbidden', { status: 403 });
  }
  const update = await request.json();
  if (update.callback_query) {
    await onButton(env, update.callback_query);
    return new Response('ok');
  }
  const msg = update.message ?? update.channel_post;
  const cmd = parseCommand(msg?.text);
  if (!msg) return new Response('ok');
  if (!cmd) {
    // 개인 대화방에서 보낸 글은 할 일 추가(또는 수정할 내용)로 받는다
    if (update.message) await handleText(env, msg);
    return new Response('ok');
  }

  const chatId = msg.chat.id;
  const name = msg.chat.title ?? msg.from?.first_name ?? '';
  if (cmd.command === 'start') {
    // 로그인한 앱이 만든 연결 코드면 계정에 연결 (계정 연결은 code = user_id)
    const account = await takeState(env, cmd.arg, 'tg');
    if (account) {
      await env.DB.prepare(
        'INSERT OR REPLACE INTO links (code, chat_id, chat_name, created_at, user_id) VALUES (?, ?, ?, ?, ?)',
      ).bind(account.user_id, chatId, name, Date.now(), account.user_id).run();
      await tg(env, 'sendMessage', { chat_id: chatId, text: MESSAGES.welcome(name) });
    } else {
      await tg(env, 'sendMessage', { chat_id: chatId, text: MESSAGES.needCode });
    }
  } else if (cmd.command === 'stop') {
    const codes = await codesForChat(env, chatId);
    await unlinkCodes(env, codes);
    await tg(env, 'sendMessage', { chat_id: chatId, text: codes.length ? MESSAGES.stopped : MESSAGES.notLinked });
  } else if (cmd.command === 'status') {
    const codes = await codesForChat(env, chatId);
    const text = codes.length ? MESSAGES.status(await pendingCount(env, codes)) : MESSAGES.notLinked;
    await tg(env, 'sendMessage', { chat_id: chatId, text });
  } else if (!(await handleCommand(env, msg, cmd))) {
    await tg(env, 'sendMessage', { chat_id: chatId, text: MESSAGES.help });
  }
  return new Response('ok');
}

/** 메시지 아래 [✅ 확인]을 누르면 끈질긴 알림을 끄고 버튼을 '확인함'으로 바꾼다 */
async function onButton(env, cq) {
  if (await handleScheduleButton(env, cq)) return;
  const ackId = /^ack:(.+)$/.exec(cq.data ?? '')?.[1];
  const ok = !!ackId && (await ackReminder(env, ackId, { chatId: cq.message?.chat?.id }));
  const text = ok ? '확인했어요. 다시 알리지 않을게요' : cq.data === 'done' ? '이미 확인했어요' : '지난 알림이에요';
  const answered = await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text });
  if (!answered.ok) console.error('버튼 응답 실패', answered.status, answered.description);
  if (!ok || !cq.message) return;
  const inline_keyboard = (cq.message.reply_markup?.inline_keyboard ?? []).map((row) =>
    row.map((b) => (b.callback_data === cq.data ? { text: '✅ 확인함', callback_data: 'done' } : b)));
  const edited = await tg(env, 'editMessageReplyMarkup', {
    chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard },
  });
  if (!edited.ok) console.error('버튼 바꾸기 실패', edited.status, edited.description);
}

/** 텔레그램이 웹훅 요청에 붙여 보낼 비밀값 (봇 토큰에서 만들어 따로 관리할 필요가 없다) */
export async function webhookSecret(env) {
  const data = new TextEncoder().encode(`amatda-webhook:${env.BOT_TOKEN}`);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

export async function tg(env, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return { status: res.status, ...(await res.json().catch(() => ({ ok: false }))) };
}
