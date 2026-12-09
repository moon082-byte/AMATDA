import 'package:flutter/material.dart';

import '../theme/app_palette.dart';
import '../theme/app_typography.dart';

/// PC(넓은 창) 2단 화면: 왼쪽 [master] 목록 + 오른쪽 상세 칸.
/// 목록에서 [openPage]로 연 화면은 새 화면으로 넘어가지 않고 오른쪽 칸에 열린다.
/// 오른쪽 칸 안에서 다시 여는 화면은 그 칸 안에서 쌓이고, 모두 닫으면 [detail](기본 화면)로 돌아온다.
class TwoPane extends StatefulWidget {
  static const masterWidth = 400.0;

  final Widget master;
  final Widget detail;

  const TwoPane({super.key, required this.master, required this.detail});

  @override
  State<TwoPane> createState() => _TwoPaneState();
}

class _TwoPaneState extends State<TwoPane> {
  final _nav = GlobalKey<NavigatorState>();

  /// 오른쪽 칸을 기본 화면으로 되돌린 뒤 [route]를 연다
  Future<T?> open<T>(Route<T> route) {
    final nav = _nav.currentState!;
    nav.popUntil((r) => r.isFirst);
    return nav.push(route);
  }

  void reset() => _nav.currentState?.popUntil((r) => r.isFirst);

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        SizedBox(
          width: TwoPane.masterWidth,
          child: _PaneSize(
            child: _DetailScope(pane: this, child: widget.master),
          ),
        ),
        VerticalDivider(width: 1, thickness: 1, color: context.palette.border),
        Expanded(
          child: _PaneSize(
            child: ClipRect(
              child: Navigator(
                key: _nav,
                onGenerateRoute: (_) => PageRouteBuilder(
                  pageBuilder: (context, animation, secondary) => widget.detail,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// 칸 안의 화면이 칸 크기를 화면 크기로 알도록 한다 (바텀시트 높이·배치 계산용)
class _PaneSize extends StatelessWidget {
  final Widget child;

  const _PaneSize({required this.child});

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => MediaQuery(
      data: MediaQuery.of(context).copyWith(size: box.biggest),
      child: child,
    ),
  );
}

/// 왼쪽 목록에만 둔다: 오른쪽 칸 안에서 여는 화면은 평소처럼 그 칸 안에 쌓인다.
class _DetailScope extends InheritedWidget {
  final _TwoPaneState pane;

  const _DetailScope({required this.pane, required super.child});

  @override
  bool updateShouldNotify(_DetailScope old) => pane != old.pane;
}

/// 화면을 연다. PC 2단 화면의 목록에서 부르면 오른쪽 칸에, 아니면 평소처럼 새 화면으로.
Future<T?> openPage<T>(
  BuildContext context,
  Widget page, {
  bool fullscreenDialog = false,
}) {
  final route = MaterialPageRoute<T>(
    fullscreenDialog: fullscreenDialog,
    builder: (_) => page,
  );
  final scope = context.getInheritedWidgetOfExactType<_DetailScope>();
  if (scope == null) return Navigator.push(context, route);
  return scope.pane.open(route);
}

/// PC 2단 화면이면 오른쪽 칸을 기본 화면으로 되돌리고 true, 아니면 false
bool resetDetail(BuildContext context) {
  final scope = context.getInheritedWidgetOfExactType<_DetailScope>();
  scope?.pane.reset();
  return scope != null;
}

/// 오른쪽 칸에 아직 연 화면이 없을 때 보여 주는 안내
class EmptyDetail extends StatelessWidget {
  final IconData icon;
  final String message;

  const EmptyDetail({super.key, required this.icon, required this.message});

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 48, color: palette.subText),
            const SizedBox(height: 12),
            Text(
              message,
              textAlign: TextAlign.center,
              style: context.text.body.copyWith(color: palette.subText),
            ),
          ],
        ),
      ),
    );
  }
}
