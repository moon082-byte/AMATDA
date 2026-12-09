import 'package:flutter/material.dart';
import '../services/push_service.dart';
import '../services/telegram_link.dart';
import '../theme/app_palette.dart';
import '../theme/app_typography.dart';
import '../utils/maybe_provider.dart';
import '../widgets/push_notification_tile.dart';
import '../widgets/settings_group.dart';
import '../widgets/telegram_link_tile.dart';

/// 처음 한 번 보여주는 '알림 받을 곳 연결' 안내: 이 기기(시스템 알림)와 텔레그램.
/// 연결하지 않고 넘어가도 되고, 나중에 설정에서 언제든 연결할 수 있다.
class ConnectSetupView extends StatelessWidget {
  final VoidCallback onDone;

  const ConnectSetupView({super.key, required this.onDone});

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final text = context.text;
    final linked = maybeProvider<TelegramLink>(context)?.linked ?? false;
    final pushOn = maybeProvider<PushService>(context)?.state == PushState.on;
    final connected = linked || pushOn;

    return Scaffold(
      backgroundColor: palette.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 48, 20, 24),
          children: [
            Text('알림 받을 곳을\n연결해 주세요', style: text.h1),
            const SizedBox(height: 10),
            Text(
              '할 일 시각이 되면 알려 드려요. 앱을 닫아 둬도 받으려면 하나 이상 연결해 주세요.',
              style: text.body.copyWith(color: palette.subText),
            ),
            const SizedBox(height: 28),
            const SettingsGroup(title: '이 기기로 받기', children: [PushNotificationTile()]),
            const SizedBox(height: 20),
            const SettingsGroup(title: '텔레그램으로 받기', children: [TelegramLinkTile()]),
            const SizedBox(height: 16),
            Text(
              '노션 연동, 다른 기기의 알림은 나중에 설정에서 할 수 있어요.',
              style: text.caption.copyWith(color: palette.subText),
            ),
            const SizedBox(height: 28),
            connected
                ? FilledButton(onPressed: onDone, child: const Text('시작하기'))
                : OutlinedButton(onPressed: onDone, child: const Text('나중에 할게요')),
          ],
        ),
      ),
    );
  }
}
