import 'package:flutter/material.dart';
import '../data/local_store.dart';
import '../services/push_service.dart';
import '../services/telegram_link.dart';
import '../utils/maybe_provider.dart';
import '../views/connect_setup_view.dart';
import 'phone_frame.dart';

/// 닉네임 다음 관문: 알림 받을 곳(시스템 알림·텔레그램)을 하나도 연결하지 않았으면 연결 안내를 한 번 보여준다.
/// 새 계정과, 아직 아무것도 연결하지 않은 기존 계정이 대상이다. 넘기거나 시작하면 이 계정에서 다시 보이지 않는다.
class ConnectGate extends StatefulWidget {
  final LocalStore store;
  final Widget child;

  const ConnectGate({super.key, required this.store, required this.child});

  @override
  State<ConnectGate> createState() => _ConnectGateState();
}

class _ConnectGateState extends State<ConnectGate> {
  late bool _done = widget.store.loadConnectIntroDone();
  bool? _show; // 서버에서 텔레그램 연결 여부를 확인한 뒤 정한다

  @override
  void initState() {
    super.initState();
    if (!_done) _decide();
  }

  Future<void> _decide() async {
    final link = maybeProvider<TelegramLink>(context, listen: false);
    try {
      await link?.refresh().timeout(const Duration(seconds: 4));
    } catch (_) {
      // 확인하지 못해도(오프라인 등) 안내는 보여준다
    }
    if (!mounted) return;
    final push = maybeProvider<PushService>(context, listen: false);
    final connected = (link?.linked ?? false) || push?.state == PushState.on;
    if (connected) return _finish(); // 이미 연결한 기존 사용자
    setState(() => _show = true);
  }

  void _finish() {
    widget.store.saveConnectIntroDone();
    setState(() => _done = true);
  }

  @override
  Widget build(BuildContext context) {
    if (_done) return widget.child;
    if (_show != true) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    // 앱 화면(Navigator) 밖이라 확인창·안내가 쓸 Navigator로 감싼다
    return NarrowFrame(
      child: Navigator(
        onGenerateRoute: (_) =>
            MaterialPageRoute(builder: (_) => ConnectSetupView(onDone: _finish)),
      ),
    );
  }
}
