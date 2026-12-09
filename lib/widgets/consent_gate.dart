import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import '../utils/maybe_provider.dart';
import '../views/consent_view.dart';
import 'phone_frame.dart';

/// 로그인·PIN 다음 관문: 지금 버전의 약관에 동의하지 않았으면 동의 화면을 먼저 보여준다.
/// (기존 사용자도 약관이 처음 생기거나 바뀌면 한 번 동의한다)
class ConsentGate extends StatelessWidget {
  final Widget child;

  const ConsentGate({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final user = maybeProvider<AuthService>(context)?.user;
    if (user == null || user.termsAgreed) return child;
    // 앱 화면(Navigator) 밖이라 체크박스·버튼이 쓸 Overlay를 갖도록 작은 Navigator로 감싼다
    return NarrowFrame(
      child: Navigator(
        onGenerateRoute: (_) => MaterialPageRoute(builder: (_) => const ConsentView()),
      ),
    );
  }
}
