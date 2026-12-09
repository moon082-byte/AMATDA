import 'package:flutter/material.dart';

import '../widgets/phone_frame.dart';
import '../widgets/two_pane.dart';
import 'main_dashboard_view.dart';
import 'memo_list_view.dart';
import 'process_view.dart';
import 'project_list_view.dart';
import 'today_tasks_view.dart';

/// 앱의 첫 화면: [홈] [메모] [프로젝트] [프로세스]를 오간다.
/// - 휴대폰: 아래 탭, 누른 항목은 새 화면으로 연다.
/// - PC(넓은 창): 왼쪽 세로 메뉴 + 목록 + 오른쪽 상세 칸 (two_pane.dart).
/// 탭은 처음 열 때 만들고(앱 시작 때 서버를 부르지 않게), 그 뒤로는 스크롤·상태를 그대로 둔다.
/// 창 크기가 바뀌어 배치가 달라져도 각 탭의 상태는 [GlobalKey]로 이어 간다.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

typedef _Tab = ({IconData icon, IconData selected, String label});

const List<_Tab> _tabs = [
  (icon: Icons.home_outlined, selected: Icons.home_rounded, label: '홈'),
  (
    icon: Icons.sticky_note_2_outlined,
    selected: Icons.sticky_note_2_rounded,
    label: '메모',
  ),
  (icon: Icons.groups_outlined, selected: Icons.groups_rounded, label: '프로젝트'),
  (icon: Icons.flag_outlined, selected: Icons.flag_rounded, label: '프로세스'),
];

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;
  final _opened = {0};
  final _keys = List.generate(_tabs.length, (_) => GlobalKey());

  static const _pages = [
    MainDashboardView(),
    MemoListView(),
    ProjectListView(),
    ProcessView(),
  ];

  void _select(int i) => setState(() {
    _tab = i;
    _opened.add(i);
  });

  Widget _page(int i) => KeyedSubtree(key: _keys[i], child: _pages[i]);

  /// PC: 홈·메모·프로젝트는 목록 + 오른쪽 상세 칸
  Widget _widePage(int i) => switch (i) {
    0 => TwoPane(master: _page(0), detail: const TodayTasksView()),
    1 => TwoPane(
      master: _page(1),
      detail: const EmptyDetail(
        icon: Icons.sticky_note_2_outlined,
        message: '왼쪽에서 메모를 고르거나\n[새 메모]를 눌러 주세요',
      ),
    ),
    2 => TwoPane(
      master: _page(2),
      detail: const EmptyDetail(
        icon: Icons.groups_outlined,
        message: '왼쪽에서 프로젝트 방을 골라 주세요',
      ),
    ),
    _ => _page(i),
  };

  Widget _stack(Widget Function(int) page) => IndexedStack(
    index: _tab,
    children: [
      for (var i = 0; i < _tabs.length; i++)
        TickerMode(
          enabled: i == _tab,
          child: _opened.contains(i) ? page(i) : const SizedBox.shrink(),
        ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    if (PhoneFrame.isWide(context)) {
      return Scaffold(
        body: Row(
          children: [
            NavigationRail(
              selectedIndex: _tab,
              onDestinationSelected: _select,
              labelType: NavigationRailLabelType.all,
              destinations: [
                for (final t in _tabs)
                  NavigationRailDestination(
                    icon: Icon(t.icon),
                    selectedIcon: Icon(t.selected),
                    label: Text(t.label),
                  ),
              ],
            ),
            const VerticalDivider(width: 1, thickness: 1),
            Expanded(child: _stack(_widePage)),
          ],
        ),
      );
    }
    return Scaffold(
      body: _stack(_page),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: _select,
        height: 64,
        destinations: [
          for (final t in _tabs)
            NavigationDestination(
              icon: Icon(t.icon),
              selectedIcon: Icon(t.selected),
              label: t.label,
            ),
        ],
      ),
    );
  }
}
