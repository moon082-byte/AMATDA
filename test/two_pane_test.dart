import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application_amatda/main.dart';
import 'package:flutter_application_amatda/widgets/dashboard_greeting.dart';
import 'package:flutter_application_amatda/widgets/two_pane.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> _boot(WidgetTester tester, Size size) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.physicalSize = size * 2;
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(const MyApp());
  await tester.pumpAndSettle();
}

Future<void> _tap(WidgetTester tester, Finder f) async {
  await tester.tap(f);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('PC: 왼쪽 메뉴 + 홈 대시보드 옆에 오늘 할일, 연 화면은 오른쪽 칸에 열리고 닫으면 돌아온다',
      (tester) async {
    await _boot(tester, const Size(1280, 800));
    expect(find.byType(NavigationRail), findsOneWidget);
    expect(find.byType(NavigationBar), findsNothing);
    expect(find.byType(DashboardGreeting), findsOneWidget);
    expect(find.textContaining('진행 중인 할 일'), findsOneWidget, reason: '오른쪽 기본 화면은 오늘 할일');
    expect(find.byTooltip('뒤로'), findsNothing, reason: '기본 화면에는 돌아갈 곳이 없다');

    await _tap(tester, find.byTooltip('설정'));
    expect(find.text('알림 받을 곳'), findsOneWidget);
    expect(find.byType(DashboardGreeting), findsOneWidget, reason: '목록은 그대로 보인다');
    await _tap(tester, find.byTooltip('뒤로'));
    expect(find.text('알림 받을 곳'), findsNothing);
    expect(find.textContaining('진행 중인 할 일'), findsOneWidget);

    // 다른 화면을 열면 오른쪽 칸을 바꾼다 (쌓이지 않는다)
    await _tap(tester, find.byTooltip('설정'));
    await _tap(tester, find.text('완료된 일들'));
    expect(find.text('알림 받을 곳'), findsNothing);
    await _tap(tester, find.text('오늘 할일').first);
    expect(find.textContaining('진행 중인 할 일'), findsOneWidget);
  });

  testWidgets('PC: [메모] 탭은 목록 옆에서 메모를 쓰고, 저장하면 오른쪽 칸이 비워진다', (tester) async {
    await _boot(tester, const Size(1280, 800));
    await _tap(tester, find.text('메모'));
    expect(find.byType(EmptyDetail), findsOneWidget);

    await _tap(tester, find.widgetWithText(FloatingActionButton, '새 메모'));
    expect(find.byType(EmptyDetail), findsNothing);
    await tester.enterText(find.byType(TextField).at(0), 'PC 메모');
    await _tap(tester, find.text('저장'));
    expect(find.byType(EmptyDetail), findsOneWidget);
    expect(find.text('PC 메모'), findsOneWidget, reason: '왼쪽 목록에 바로 보인다');
  });

  testWidgets('휴대폰 폭에서는 지금처럼 아래 탭과 새 화면', (tester) async {
    await _boot(tester, const Size(390, 844));
    expect(find.byType(NavigationBar), findsOneWidget);
    expect(find.byType(NavigationRail), findsNothing);
    expect(find.byType(TwoPane), findsNothing);
  });
}
