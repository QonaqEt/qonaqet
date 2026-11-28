/// Aktiv kampaniya (backend `ActiveCampaignDto`): ana səhifə karuseli və ianə axını.
final class Campaign {
  const Campaign({
    required this.id,
    required this.title,
    required this.slug,
    required this.description,
    required this.categoryId,
    required this.endsAt,
    required this.goalQepik,
    required this.raisedQepik,
    required this.progressPercent,
    this.bannerFileId,
  });

  final String id;
  final String title;
  final String slug;
  final String description;
  final String? bannerFileId;
  final String categoryId;
  final DateTime endsAt;
  final int goalQepik;
  final int raisedQepik;
  final int progressPercent;

  double get progress => (progressPercent.clamp(0, 100)) / 100;
}
