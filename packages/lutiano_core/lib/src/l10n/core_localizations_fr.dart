// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'core_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class CoreLocalizationsFr extends CoreLocalizations {
  CoreLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get retry => 'Réessayer';

  @override
  String get all => 'Tous';

  @override
  String get loading => 'Chargement';

  @override
  String get addToCart => 'Ajouter au panier';

  @override
  String get decreaseQuantity => 'Diminuer la quantité';

  @override
  String get increaseQuantity => 'Augmenter la quantité';

  @override
  String quantityValue(String value) {
    return 'Quantité $value';
  }

  @override
  String get errUnexpected => 'Une erreur est survenue. Réessayez.';

  @override
  String get errNetwork =>
      'Connexion impossible pour le moment. Vérifiez votre connexion internet et réessayez.';

  @override
  String get errSessionExpired => 'Votre session a expiré. Reconnectez-vous.';

  @override
  String get errForbidden => 'Vous n\'avez pas l\'autorisation de faire cela.';

  @override
  String errGeneric(int status) {
    return 'Une erreur est survenue ($status). Réessayez.';
  }

  @override
  String get takePhoto => 'Prendre une photo';

  @override
  String get chooseFromGallery => 'Choisir dans la galerie';

  @override
  String get addPhoto => 'Ajouter une photo';

  @override
  String get orderAlertsChannel => 'Alertes de commande';

  @override
  String get themeTitle => 'Apparence';

  @override
  String get themeSystem => 'Comme le téléphone';

  @override
  String get themeLight => 'Clair';

  @override
  String get themeDark => 'Sombre';

  @override
  String get updateSoftTitle => 'Une nouvelle version est disponible';

  @override
  String updateSoftBody(String appName) {
    return 'Mettez à jour $appName pour profiter des dernières améliorations.';
  }

  @override
  String get updateForcedTitle => 'Une mise à jour est nécessaire';

  @override
  String updateForcedBody(String appName) {
    return 'Mettez à jour $appName pour continuer à l’utiliser.';
  }

  @override
  String get updateMaintenanceTitle => 'Nous revenons très vite';

  @override
  String updateMaintenanceBody(String appName) {
    return '$appName est momentanément indisponible. Réessayez dans quelques minutes.';
  }

  @override
  String get updateNow => 'Mettre à jour';

  @override
  String get updateLater => 'Plus tard';

  @override
  String get updateCheckAgain => 'Réessayer';
}
