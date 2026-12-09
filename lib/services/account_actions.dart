import '../config/bot_config.dart';
import 'auth_service.dart';

/// 계정 처리 (서버: bot/src/account.js)

/// 지금 버전의 이용약관·개인정보 수집에 동의한다
Future<void> agreeTerms(AuthService auth) async {
  await auth.api.post(
    '/api/account/consent',
    {'version': kTermsVersion, 'agree': true},
  );
  if (auth.user case final user?) auth.updateUser(user.copyWith(termsAgreed: true));
}

/// 회원 탈퇴: 서버에서 계정과 데이터를 지우고, 이 기기의 데이터도 지운 뒤 로그인 화면으로 돌아간다
Future<void> deleteAccount(AuthService auth) async {
  final user = auth.user;
  await auth.api.post('/api/account/delete', {'confirm': '탈퇴'});
  auth.forget();
  if (user != null) await auth.store.forUser(user.id).clearAccount();
}
