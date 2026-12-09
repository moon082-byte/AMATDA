import 'package:flutter/material.dart';
import '../config/bot_config.dart';
import '../services/app_update.dart';
import '../theme/app_palette.dart';
import '../theme/app_typography.dart';
import '../utils/links.dart';
import 'settings_group.dart';

/// 설정 화면 '정보' 그룹: 버전(빌드 번호), 이용약관, 개인정보처리방침
class InfoSettingsGroup extends StatelessWidget {
  const InfoSettingsGroup({super.key});

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final build = appBuildId.isEmpty ? '' : ' (${appBuildId.substring(0, appBuildId.length.clamp(0, 7))})';
    Widget link(IconData icon, String title, String url) => InkWell(
          onTap: () => openExternalLink(context, url),
          child: SettingsTile(
            icon: icon,
            iconColor: palette.subText,
            title: title,
            trailing: Icon(Icons.open_in_new_rounded, size: 18, color: palette.subText),
          ),
        );

    return SettingsGroup(
      title: '정보',
      children: [
        SettingsTile(
          icon: Icons.info_rounded,
          iconColor: palette.subText,
          title: '버전',
          trailing: Text('1.0.0$build', style: context.text.caption),
        ),
        link(Icons.description_rounded, '이용약관', kTermsUrl),
        link(Icons.privacy_tip_rounded, '개인정보처리방침', kPrivacyUrl),
      ],
    );
  }
}
