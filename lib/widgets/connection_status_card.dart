import 'package:flutter/material.dart';
import '../services/notion_service.dart';
import '../services/push_service.dart';
import '../services/telegram_link.dart';
import '../theme/app_palette.dart';
import '../theme/app_typography.dart';
import '../utils/maybe_provider.dart';
import '../views/notion_settings_page.dart';
import 'common/app_card.dart';

/// 설정 맨 위 '연결 상태' 카드: 시스템 알림·텔레그램·노션이 켜졌는지 한눈에 보여준다.
/// 시스템 알림·텔레그램을 누르면 [notifyKey] 묶음(알림 받을 곳)으로, 노션을 누르면 노션 설정으로 간다.
class ConnectionStatusCard extends StatelessWidget {
  final GlobalKey notifyKey;

  const ConnectionStatusCard({super.key, required this.notifyKey});

  @override
  Widget build(BuildContext context) {
    final link = maybeProvider<TelegramLink>(context);
    final push = maybeProvider<PushService>(context);
    final notion = maybeProvider<NotionService>(context);
    if (link == null || !link.available) return const SizedBox.shrink(); // 로그인하지 않음

    void showNotify() {
      final target = notifyKey.currentContext;
      if (target != null) Scrollable.ensureVisible(target, duration: const Duration(milliseconds: 300));
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: 28),
      child: AppCard(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        child: Row(
          children: [
            _Status(icon: Icons.phonelink_ring_rounded, label: '시스템 알림', on: push?.state == PushState.on, onTap: showNotify),
            _Status(icon: Icons.send_rounded, label: '텔레그램', on: link.linked, onTap: showNotify),
            if (notion != null && notion.available)
              _Status(
                icon: Icons.menu_book_rounded,
                label: '노션',
                on: notion.enabled,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotionSettingsPage())),
              ),
          ],
        ),
      ),
    );
  }
}

class _Status extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool on;
  final VoidCallback onTap;

  const _Status({required this.icon, required this.label, required this.on, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final text = context.text;
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Icon(icon, color: on ? palette.success : palette.checkboxIdle),
              const SizedBox(height: 6),
              Text(label, style: text.caption),
              const SizedBox(height: 2),
              Text(
                on ? '켜짐' : '꺼짐',
                style: text.micro.copyWith(color: on ? palette.success : palette.subText, fontWeight: FontWeight.w700),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
