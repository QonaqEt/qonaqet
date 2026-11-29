abstract interface class ProfileRepository {
  /// `DELETE me`: hesab soft delete olunur və giriş bloklanır; email sonra yenidən istifadə oluna bilər.
  Future<void> deleteAccount({String? reason});
}
