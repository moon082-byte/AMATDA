import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/bot_config.dart';
import '../services/account_actions.dart';
import '../services/api_client.dart';
import '../services/auth_service.dart';
import '../theme/app_palette.dart';
import '../theme/app_typography.dart';
import '../utils/links.dart';

/// 처음 로그인했을 때(약관이 바뀌었을 때도) 이용약관·개인정보 수집·이용에 동의받는 화면.
/// 필수 항목에 모두 동의해야 앱을 쓸 수 있다. 동의하지 않으면 로그아웃할 수 있다.
class ConsentView extends StatefulWidget {
  const ConsentView({super.key});

  @override
  State<ConsentView> createState() => _ConsentViewState();
}

class _ConsentViewState extends State<ConsentView> {
  final _checked = [false, false, false]; // 이용약관, 개인정보, 만 14세 이상
  bool _busy = false;
  String? _error;

  bool get _all => _checked.every((c) => c);

  Future<void> _agree() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await agreeTerms(context.read<AuthService>());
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
    Widget item(int i, String label, {String? detail, String? link}) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CheckboxListTile(
              value: _checked[i],
              onChanged: (v) => setState(() => _checked[i] = v ?? false),
              controlAffinity: ListTileControlAffinity.leading,
              contentPadding: EdgeInsets.zero,
              title: Text(label, style: text.body),
              secondary: link == null
                  ? null
                  : TextButton(onPressed: () => openExternalLink(context, link), child: const Text('보기')),
            ),
            if (detail != null)
              Padding(
                padding: const EdgeInsets.only(left: 52, bottom: 8),
                child: Text(detail, style: text.caption.copyWith(color: palette.subText)),
              ),
          ],
        );

    return Scaffold(
      backgroundColor: palette.card,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 48, 24, 24),
          children: [
            Text('아맞다를 시작하기 전에\n약관을 확인해 주세요', style: text.h1),
            const SizedBox(height: 24),
            CheckboxListTile(
              value: _all,
              onChanged: (v) => setState(() => _checked.fillRange(0, 3, v ?? false)),
              controlAffinity: ListTileControlAffinity.leading,
              contentPadding: EdgeInsets.zero,
              title: Text('모두 동의해요', style: text.title),
            ),
            const Divider(),
            item(0, '[필수] 이용약관 동의', link: kTermsUrl),
            item(
              1,
              '[필수] 개인정보 수집·이용 동의',
              link: kPrivacyUrl,
              detail: '수집 항목: 구글 계정 정보(이메일·이름·사진), 직접 입력한 닉네임·업무 데이터, '
                  '연결한 텔레그램·푸시·노션 정보\n목적: 할 일 관리, 기기 간 동기화, 알림 발송\n'
                  '보관 기간: 회원 탈퇴할 때까지 (백업은 최대 30일 뒤 삭제)',
            ),
            item(2, '[필수] 만 14세 이상이에요'),
            if (_error case final error?) ...[
              const SizedBox(height: 8),
              Text(error, style: text.caption.copyWith(color: palette.danger)),
            ],
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _all && !_busy ? _agree : null,
              child: Text(_busy ? '저장하는 중…' : '동의하고 시작하기'),
            ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: _busy ? null : context.read<AuthService>().signOut,
              child: Text('동의하지 않고 로그아웃', style: TextStyle(color: palette.subText)),
            ),
          ],
        ),
      ),
    );
  }
}
