import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/room_provider.dart';
import '../providers/routine_provider.dart';
import '../services/auth_service.dart';
import '../theme/app_palette.dart';
import '../utils/maybe_provider.dart';
import '../utils/typed_confirm_dialog.dart';
import '../views/account_delete_page.dart';
import 'settings_group.dart';

/// 설정 화면 맨 아래 '주의' 묶음: 데이터 초기화, 회원 탈퇴 (실수로 누르지 않도록 다른 설정과 떨어뜨려 둔다)
class DangerSettingsGroup extends StatelessWidget {
  const DangerSettingsGroup({super.key});

  Future<void> _resetData(BuildContext context) async {
    final ok = await confirmTyped(
      context,
      title: '데이터를 초기화할까요?',
      message: '모든 업무방·할 일·루틴을 지워요. 같은 계정으로 로그인한 모든 기기에서 지워지고 되돌릴 수 없어요.\n'
          '계정과 메모, 텔레그램·노션 연결은 그대로예요.',
      word: '초기화',
      action: '초기화',
    );
    if (!context.mounted || !ok) return;
    context.read<RoomProvider>().clearAll();
    context.read<RoutineProvider>().clearAll();
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('데이터를 초기화했어요')));
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final signedIn = maybeProvider<AuthService>(context)?.user != null;
    Widget row(IconData icon, String title, String subtitle, VoidCallback onTap) => InkWell(
          onTap: onTap,
          child: SettingsTile(
            icon: icon,
            iconColor: palette.danger,
            title: title,
            subtitle: subtitle,
            trailing: Icon(Icons.chevron_right_rounded, color: palette.checkboxIdle),
          ),
        );

    return SettingsGroup(
      title: '주의',
      children: [
        row(Icons.restart_alt_rounded, '데이터 초기화', '모든 업무방·할 일·루틴을 지워요', () => _resetData(context)),
        if (signedIn)
          row(
            Icons.person_remove_rounded,
            '회원 탈퇴',
            '계정과 모든 데이터를 지워요',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AccountDeletePage())),
          ),
      ],
    );
  }
}
