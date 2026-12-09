import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/notification_provider.dart';
import '../services/telegram_link.dart';
import '../theme/app_palette.dart';
import '../utils/maybe_provider.dart';
import 'push_notification_tile.dart';
import 'settings_group.dart';
import 'telegram_link_tile.dart';
import 'telegram_nag_tile.dart';

/// 설정 화면 '알림 받을 곳' 묶음: 이 기기(시스템 알림), 텔레그램(+ 끈질긴 알림), 앱 화면 알림.
/// 시스템 알림·텔레그램은 서버가 보내므로 앱 화면 알림을 꺼도 계속 온다.
class NotifySettingsGroup extends StatelessWidget {
  const NotifySettingsGroup({super.key});

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final notif = context.watch<NotificationProvider>();
    final link = maybeProvider<TelegramLink>(context);

    return Padding(
      padding: const EdgeInsets.only(bottom: 28),
      child: SettingsGroup(
        title: '알림 받을 곳',
        children: [
          const PushNotificationTile(),
          if (link != null) const TelegramLinkTile(),
          if (link != null && link.available && link.linked) const TelegramNagTile(),
          SettingsTile(
            icon: Icons.notifications_rounded,
            iconColor: notif.enabled ? palette.warning : palette.subText,
            title: '앱 화면 알림',
            subtitle: '앱을 켜 둔 동안 리마인더 시각에 화면에 띄워요',
            trailing: Switch(value: notif.enabled, onChanged: (_) => notif.toggle()),
          ),
        ],
      ),
    );
  }
}
