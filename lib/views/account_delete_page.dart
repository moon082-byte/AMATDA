import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/account_actions.dart';
import '../services/api_client.dart';
import '../services/auth_service.dart';
import '../theme/app_palette.dart';
import '../theme/app_typography.dart';

/// 회원 탈퇴: 지워지는 것을 알려 주고, '탈퇴'를 입력해야 진행한다. 되돌릴 수 없다.
class AccountDeletePage extends StatefulWidget {
  const AccountDeletePage({super.key});

  @override
  State<AccountDeletePage> createState() => _AccountDeletePageState();
}

class _AccountDeletePageState extends State<AccountDeletePage> {
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  static const _items = [
    '계정 정보(구글 이메일·이름·사진, 닉네임·자기소개)',
    '업무방·할 일·세부 항목·메모·루틴 (모든 기기에서)',
    '텔레그램 연결과 예약된 알림, 시스템 알림 구독, 알림함',
    '노션 연동 설정 (노션에 이미 만든 페이지는 노션에 남아요)',
    '프로젝트방 참여 (내가 맡은 진행 중 업무는 담당자 없음이 돼요)',
  ];

  @override
  void dispose() {
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      // 성공하면 로그인 화면으로 바뀌면서 이 화면도 사라진다
      await deleteAccount(context.read<AuthService>());
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.isOffline ? '인터넷 연결 후 다시 시도해 주세요' : e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final text = context.text;
    final ready = _confirm.text.trim() == '탈퇴' && !_busy;
    return Scaffold(
      appBar: AppBar(title: const Text('회원 탈퇴')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
        children: [
          Text('탈퇴하면 아래 내용이 모두 지워지고\n되돌릴 수 없어요', style: text.h2),
          const SizedBox(height: 16),
          for (final item in _items)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text('• $item', style: text.body),
            ),
          const SizedBox(height: 8),
          Text(
            '내가 팀장인 프로젝트방은 가장 먼저 들어온 팀원이 새 팀장이 되고, 팀원이 없으면 방이 지워져요.\n'
            '서버 백업에는 최대 30일 동안 남았다가 사라져요.',
            style: text.caption.copyWith(color: palette.subText),
          ),
          const SizedBox(height: 24),
          TextField(
            controller: _confirm,
            onChanged: (_) => setState(() => _error = null),
            decoration: InputDecoration(
              labelText: "확인을 위해 '탈퇴'를 입력해 주세요",
              errorText: _error,
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: ready ? _delete : null,
            style: FilledButton.styleFrom(backgroundColor: palette.danger),
            child: Text(_busy ? '탈퇴하는 중…' : '회원 탈퇴'),
          ),
        ],
      ),
    );
  }
}
