import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_application_amatda/data/local_store.dart';
import 'package:flutter_application_amatda/main.dart';
import 'package:flutter_application_amatda/services/auth_service.dart';
import 'package:flutter_application_amatda/views/account_delete_page.dart';
import 'support/fake_server.dart';

Future<(LocalStore, AuthService)> _signedIn(WidgetTester tester, FakeServer server) async {
  final pair = await tester.runAsync(() async {
    final store = await LocalStore.open();
    final auth = AuthService(store: store, client: server.client, apiUrl: 'https://api.test');
    await auth.init(loginCode: 'login-ok');
    return (store, auth);
  });
  return pair!;
}

Future<void> _settle(WidgetTester tester) async {
  await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('약관 동의 여부: 서버가 false라고 할 때만 동의를 받는다 (예전 저장값에는 없음)', () {
    const base = {'id': 'u', 'email': 'a@x.com'};
    expect(AppUser.fromJson(base).termsAgreed, isTrue);
    expect(AppUser.fromJson({...base, 'termsAgreed': false}).termsAgreed, isFalse);
    expect(AppUser.fromJson({...base, 'termsAgreed': false}).copyWith(termsAgreed: true).toJson()['termsAgreed'], isTrue);
  });

  testWidgets('약관에 동의하지 않은 계정은 동의 화면부터: 필수 항목을 모두 체크해야 시작할 수 있다', (tester) async {
    tester.view.physicalSize = const Size(390 * 2, 844 * 2);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final server = FakeServer()..user['owner'] = false;
    server.user['termsAgreed'] = false;
    final (store, auth) = await _signedIn(tester, server);

    await tester.pumpWidget(MyApp(store: store, auth: auth));
    await _settle(tester);
    expect(find.text('아맞다를 시작하기 전에\n약관을 확인해 주세요'), findsOneWidget);
    final start = find.widgetWithText(FilledButton, '동의하고 시작하기');
    expect(tester.widget<FilledButton>(start).onPressed, isNull);

    await tester.tap(find.text('[필수] 이용약관 동의'));
    await tester.pump();
    expect(tester.widget<FilledButton>(start).onPressed, isNull); // 하나만 체크해서는 안 된다
    await tester.tap(find.text('모두 동의해요'));
    await tester.pump();
    await tester.tap(start);
    await _settle(tester);

    expect(server.user['termsAgreed'], isTrue);
    expect(auth.user!.termsAgreed, isTrue);
    expect(find.text('아맞다를 시작하기 전에\n약관을 확인해 주세요'), findsNothing);
    expect(store.loadSession()!.user['termsAgreed'], isTrue); // 다시 열어도 묻지 않는다
  });

  testWidgets("회원 탈퇴: '탈퇴'를 입력해야 버튼이 켜지고, 탈퇴하면 이 기기의 데이터를 지우고 로그아웃한다", (tester) async {
    final server = FakeServer();
    final (store, auth) = await _signedIn(tester, server);
    await tester.runAsync(() => store.forUser('u_1').saveRoutines([]));
    expect(store.forUser('u_1').loadRoutines(), isNotNull);

    await tester.pumpWidget(ChangeNotifierProvider.value(
      value: auth,
      child: const MaterialApp(home: AccountDeletePage()),
    ));
    final button = find.widgetWithText(FilledButton, '회원 탈퇴');
    await tester.enterText(find.byType(TextField), '네');
    await tester.pump();
    expect(tester.widget<FilledButton>(button).onPressed, isNull);

    await tester.enterText(find.byType(TextField), '탈퇴');
    await tester.pump();
    await tester.tap(button);
    await _settle(tester);

    expect(server.accountDeleted, isTrue);
    expect(auth.status, AuthStatus.signedOut);
    expect(store.loadSession(), isNull);
    expect(store.forUser('u_1').loadRoutines(), isNull);
  });
}
