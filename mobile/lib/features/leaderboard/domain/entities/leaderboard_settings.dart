/// Reytinqdə görünmə: opt-in və ləqəb. [displayName] lövhədə necə görünəcəyin (ləqəb və ya ad + baş hərf).
final class LeaderboardSettings {
  const LeaderboardSettings({required this.optIn, required this.displayName, this.nickname});

  static const nicknameMaxLength = 30;

  final bool optIn;
  final String? nickname;
  final String displayName;
}
