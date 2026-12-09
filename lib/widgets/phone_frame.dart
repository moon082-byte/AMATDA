import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/app_palette.dart';

/// 앱 전체 틀. 휴대폰 폭이면 그대로, 넓은 화면이면 가운데에 놓는다.
/// - 창 폭이 [wideMinWidth] 이상(PC): [wideMaxWidth]까지 넓혀 홈을 2단으로 쓴다 (home_shell.dart).
///   로그인·PIN·동의 같은 관문 화면은 [NarrowFrame]으로 다시 휴대폰 폭에 맞춘다.
/// - 그보다 좁으면: [maxWidth](휴대폰 폭)로 가운데에 표시한다.
/// 바텀시트·다이얼로그도 이 폭 안에 뜨도록 화면 크기 정보를 함께 줄인다.
/// 창 크기가 바뀌어도 앱 상태가 유지되도록 위젯 구조는 늘 같게 둔다.
class PhoneFrame extends StatelessWidget {
  static const maxWidth = 480.0;
  static const wideMinWidth = 900.0;
  static const wideMaxWidth = 1280.0;

  final Widget child;

  const PhoneFrame({super.key, required this.child});

  /// 이 창에서 2단 화면을 쓰는지 (화면 크기는 [PhoneFrame]이 줄인 값 기준)
  static bool isWide(BuildContext context) =>
      MediaQuery.sizeOf(context).width >= wideMinWidth;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final screen = media.size.width;
    final limit = screen >= wideMinWidth ? wideMaxWidth : maxWidth;
    return _Frame(width: math.min(screen, limit), media: media, child: child);
  }
}

/// 넓은 창(PC)에서도 휴대폰 폭으로 보여야 하는 화면(로그인·PIN·동의 등)을 감싼다.
/// 좁은 창에서는 아무것도 바꾸지 않는다.
class NarrowFrame extends StatelessWidget {
  final Widget child;

  const NarrowFrame({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final width = math.min(media.size.width, PhoneFrame.maxWidth);
    return _Frame(width: width, media: media, child: child);
  }
}

/// [width] 폭의 가운데 칸. 남는 양옆은 어둡게 칠한다.
class _Frame extends StatelessWidget {
  final double width;
  final MediaQueryData media;
  final Widget child;

  const _Frame({required this.width, required this.media, required this.child});

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ColoredBox(
      color: isDark ? const Color(0xFF0E0E12) : palette.border,
      child: Center(
        child: Container(
          width: width,
          decoration: BoxDecoration(
            color: palette.background,
            boxShadow: const [
              BoxShadow(color: Color(0x1A000000), blurRadius: 40),
            ],
          ),
          child: MediaQuery(
            data: media.copyWith(size: Size(width, media.size.height)),
            child: ClipRect(child: child),
          ),
        ),
      ),
    );
  }
}
