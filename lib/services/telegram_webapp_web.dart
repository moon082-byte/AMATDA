/// 웹 구현: 텔레그램 미니앱 안이면 Telegram.WebApp.openLink로 주소를 기기의 브라우저에서 연다.
library;

import 'dart:js_interop';

@JS('Telegram.WebApp.openLink')
external void _openLink(String url);

/// 미니앱 밖(일반 브라우저)이거나 실패하면 false
bool openOutsideTelegram(String url) {
  try {
    _openLink(url);
    return true;
  } catch (_) {
    return false;
  }
}
