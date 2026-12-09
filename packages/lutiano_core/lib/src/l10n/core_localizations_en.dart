// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'core_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class CoreLocalizationsEn extends CoreLocalizations {
  CoreLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get retry => 'Retry';

  @override
  String get all => 'All';

  @override
  String get loading => 'Loading';

  @override
  String get addToCart => 'Add to cart';

  @override
  String get decreaseQuantity => 'Decrease quantity';

  @override
  String get increaseQuantity => 'Increase quantity';

  @override
  String quantityValue(String value) {
    return 'Quantity $value';
  }

  @override
  String get errUnexpected => 'Something went wrong. Try again.';

  @override
  String get errNetwork =>
      'We couldn’t connect right now. Check your internet connection and try again.';

  @override
  String get errSessionExpired => 'Your session has expired. Sign in again.';

  @override
  String get errForbidden => 'You do not have permission to do this.';

  @override
  String errGeneric(int status) {
    return 'Something went wrong ($status). Try again.';
  }

  @override
  String get takePhoto => 'Take a photo';

  @override
  String get chooseFromGallery => 'Choose from gallery';

  @override
  String get addPhoto => 'Add a photo';

  @override
  String get orderAlertsChannel => 'Order alerts';

  @override
  String get themeTitle => 'Appearance';

  @override
  String get themeSystem => 'Same as phone';

  @override
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get updateSoftTitle => 'A new version is ready';

  @override
  String updateSoftBody(String appName) {
    return 'Update $appName to get the latest improvements.';
  }

  @override
  String get updateForcedTitle => 'It’s time for an update!';

  @override
  String updateForcedBody(String appName) {
    return 'Update $appName to keep using it.';
  }

  @override
  String get updateMaintenanceTitle => 'We’ll be right back';

  @override
  String updateMaintenanceBody(String appName) {
    return '$appName is temporarily unavailable. Try again in a few minutes.';
  }

  @override
  String get updateNow => 'Update now';

  @override
  String get updateLater => 'Later';

  @override
  String get updateCheckAgain => 'Check again';
}
