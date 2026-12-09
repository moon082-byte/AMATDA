import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/theme_provider.dart';
import '../theme/app_palette.dart';
import '../widgets/account_tile.dart';
import '../widgets/admin_settings_group.dart';
import '../widgets/common/app_page.dart';
import '../widgets/connection_status_card.dart';
import '../widgets/danger_settings_group.dart';
import '../widgets/info_settings_group.dart';
import '../widgets/notify_settings_group.dart';
import '../widgets/notion_settings_group.dart';
import '../widgets/pin_settings_tile.dart';
import '../widgets/settings_group.dart';
import '../widgets/theme_mode_selector.dart';

/// 설정 화면: 연결 상태 → 계정 → 알림 받을 곳 → 연동 → 보안 → 관리자 → 화면 → 정보 → 주의(초기화·탈퇴)
class SettingsView extends StatefulWidget {
  const SettingsView({super.key});

  @override
  State<SettingsView> createState() => _SettingsViewState();
}

class _SettingsViewState extends State<SettingsView> {
  final _notifyKey = GlobalKey();

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final themeProvider = context.watch<ThemeProvider>();

    return AppPage(
      title: '설정',
      slivers: [
        paddedSliver(top: 12, [
          ConnectionStatusCard(notifyKey: _notifyKey),
          const AccountGroup(),
          NotifySettingsGroup(key: _notifyKey),
          const NotionSettingsGroup(),
          const PinSettingsGroup(),
          const AdminSettingsGroup(),
          SettingsGroup(
            title: '화면',
            children: [
              Column(
                children: [
                  SettingsTile(
                    icon: Icons.palette_rounded,
                    iconColor: palette.accent,
                    title: '테마',
                    subtitle: '앱의 밝기 모드를 선택해요',
                  ),
                  Padding(
                    padding: const EdgeInsets.only(top: 4, bottom: 14),
                    child: ThemeModeSelector(
                      value: themeProvider.themeMode,
                      onChanged: themeProvider.setThemeMode,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 28),
          const InfoSettingsGroup(),
          const SizedBox(height: 28),
          const DangerSettingsGroup(),
        ]),
      ],
    );
  }
}
