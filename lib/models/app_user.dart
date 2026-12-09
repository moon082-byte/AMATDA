/// 로그인한 사용자
class AppUser {
  final String id;
  final String email;
  final String name;
  final String picture;

  /// 주인 계정이면 로그인 도입 전 기기 데이터를 가져올 수 있다
  final bool owner;

  /// 지금 버전의 이용약관·개인정보 수집에 동의했는지 (false면 동의 화면을 먼저 보여준다)
  final bool termsAgreed;

  const AppUser({
    required this.id,
    required this.email,
    this.name = '',
    this.picture = '',
    this.owner = false,
    this.termsAgreed = true,
  });

  factory AppUser.fromJson(Map<String, dynamic> j) => AppUser(
        id: j['id'] as String,
        email: j['email'] as String,
        name: j['name'] as String? ?? '',
        picture: j['picture'] as String? ?? '',
        owner: j['owner'] == true,
        // 예전 서버·저장된 로그인에는 값이 없다: 서버가 false라고 할 때만 동의를 받는다
        termsAgreed: j['termsAgreed'] != false,
      );

  AppUser copyWith({bool? termsAgreed}) => AppUser(
        id: id,
        email: email,
        name: name,
        picture: picture,
        owner: owner,
        termsAgreed: termsAgreed ?? this.termsAgreed,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'email': email,
        'name': name,
        'picture': picture,
        'owner': owner,
        'termsAgreed': termsAgreed,
      };
}
