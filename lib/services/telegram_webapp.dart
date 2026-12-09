/// 텔레그램 미니앱 기능(웹). 웹이 아닌 플랫폼에서는 아무 동작도 하지 않는다.
library;

export 'telegram_webapp_stub.dart' if (dart.library.js_interop) 'telegram_webapp_web.dart';
