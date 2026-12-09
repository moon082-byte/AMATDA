import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_application_amatda/data/local_store.dart';
import 'package:flutter_application_amatda/main.dart';
import 'package:flutter_application_amatda/services/auth_service.dart';
import 'support/fake_server.dart';
import 'support/prefs.dart';

const _intro = '알림 받을 곳을\n연결해 주세요';

Future<LocalStore> _open(WidgetTester tester, FakeServer server) async {
  tester.view.physicalSize = const Size(390 * 2, 844 * 2);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  final (store, auth) = (await tester.runAsync(() async {
    final store = await LocalStore.open();
    final auth = AuthService(store: store, client: server.client, apiUrl: 'https://api.test');
    await auth.init(loginCode: 'login-ok');
    return (store, auth);
  }))!;
  await tester.pumpWidget(MyApp(store: store, auth: auth));
  await _settle(tester);
  return store;
}

Future<void> _settle(WidgetTester tester) async {
  await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('아무것도 연결하지 않은 계정은 알림 받을 곳 안내를 한 번 본다', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final store = await _open(tester, FakeServer());
    expect(find.text(_intro), findsOneWidget);
    expect(find.text('이 기기로 받기'), findsOneWidget);
    expect(find.text('텔레그램 알림'), findsOneWidget);

    await tester.tap(find.text('나중에 할게요'));
    await _settle(tester);
    expect(find.text(_intro), findsNothing);
    expect(store.forUser('u_1').loadConnectIntroDone(), isTrue, reason: '다시 열어도 보이지 않는다');
  });

  testWidgets('텔레그램을 이미 연결한 기존 사용자는 안내 없이 바로 시작한다', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final store = await _open(tester, FakeServer()..telegramLinked = true);
    expect(find.text(_intro), findsNothing);
    expect(store.forUser('u_1').loadConnectIntroDone(), isTrue);
  });

  testWidgets('설정: 연결 상태 카드, 앱 화면 알림을 꺼도 연결 줄은 보이고, 초기화는 글자를 입력해야 된다', (tester) async {
    SharedPreferences.setMockInitialValues(introDone());
    await _open(tester, FakeServer());
    await tester.tap(find.byTooltip('설정'));
    await _settle(tester);
    expect(find.text('꺼짐'), findsWidgets, reason: '연결 상태 카드');

    final appAlert = find.ancestor(of: find.text('앱 화면 알림'), matching: find.byType(Row)).first;
    await tester.tap(find.descendant(of: appAlert, matching: find.byType(Switch)));
    await _settle(tester);
    expect(find.text('텔레그램 알림'), findsOneWidget, reason: '앱 화면 알림은 팝업만 끈다');

    await tester.scrollUntilVisible(find.text('데이터 초기화'), 200, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('데이터 초기화'));
    await tester.pumpAndSettle();
    final reset = find.widgetWithText(FilledButton, '초기화');
    expect(tester.widget<FilledButton>(reset).onPressed, isNull);
    await tester.enterText(find.byType(TextField), '초기화');
    await tester.pump();
    expect(tester.widget<FilledButton>(reset).onPressed, isNotNull);
    await tester.tap(find.text('취소'));
    await tester.pumpAndSettle();
    expect(find.text('회원 탈퇴'), findsOneWidget, reason: '탈퇴도 주의 묶음에');
  });
}
