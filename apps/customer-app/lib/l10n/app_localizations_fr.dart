// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'LUTIANO';

  @override
  String get coffee => 'Coffee';

  @override
  String get tagline => 'Un café d\'exception, plus près de vous.';

  @override
  String get logIn => 'Se connecter';

  @override
  String get signUp => 'S\'inscrire';

  @override
  String get noAccount => 'Pas encore de compte ?';

  @override
  String get logInToYourAccount => 'Connectez-vous à votre compte';

  @override
  String get accessYourOrders =>
      'Accédez à vos commandes, vos récompenses et plus encore.';

  @override
  String get sessionEnded =>
      'Votre session a pris fin. Connectez-vous à nouveau.';

  @override
  String get phoneNumber => 'Numéro de téléphone';

  @override
  String get enterValidPhone =>
      'Entrez un numéro mobile camerounais (6XX XXX XXX).';

  @override
  String get password => 'Mot de passe';

  @override
  String get enterYourPassword => 'Entrez votre mot de passe.';

  @override
  String get passwordTooShort => 'Utilisez au moins 10 caractères.';

  @override
  String get passwordsDoNotMatch => 'Les mots de passe ne correspondent pas.';

  @override
  String get showPassword => 'Afficher le mot de passe';

  @override
  String get hidePassword => 'Masquer le mot de passe';

  @override
  String get signingIn => 'Connexion…';

  @override
  String get sendMeACode => 'M\'envoyer un code';

  @override
  String get forgotPassword => 'Mot de passe oublié ?';

  @override
  String get or => 'ou';

  @override
  String get continueWithGoogle => 'Continuer avec Google';

  @override
  String get continueWithApple => 'Continuer avec Apple';

  @override
  String get createYourAccount => 'Créez votre compte';

  @override
  String get fullName => 'Nom complet';

  @override
  String get firstName => 'Prénom';

  @override
  String get checkoutSignInTitle => 'Confirmez votre numéro';

  @override
  String get checkoutSignInMessage =>
      'Nous enverrons un code par SMS. Une fois confirmé, votre commande est placée sur votre compte.';

  @override
  String get enterYourName => 'Entrez votre nom.';

  @override
  String get emailOptional => 'E-mail (facultatif)';

  @override
  String get enterValidEmail => 'Entrez une adresse e-mail valide.';

  @override
  String get iAgreeTo => 'J\'accepte les';

  @override
  String get and => 'et la';

  @override
  String get iAgreeToTermsAndPrivacy =>
      'J\'accepte les conditions d\'utilisation et la politique de confidentialité';

  @override
  String get acceptTermsToContinue => 'Acceptez les conditions pour continuer.';

  @override
  String get createAccount => 'Créer le compte';

  @override
  String get pleaseWait => 'Veuillez patienter…';

  @override
  String get verifyAccount => 'Vérifier le compte';

  @override
  String get verifyYourPhone => 'Vérifiez votre téléphone';

  @override
  String enterCodeSentTo(String phone) {
    return 'Entrez le code à 6 chiffres envoyé au $phone.';
  }

  @override
  String get verify => 'Vérifier';

  @override
  String get verifying => 'Vérification…';

  @override
  String get resendCode => 'Renvoyer le code';

  @override
  String resendIn(int seconds) {
    return 'Renvoyer le code dans $seconds s';
  }

  @override
  String get codeSent => 'Un nouveau code a été envoyé.';

  @override
  String get resetPassword => 'Réinitialiser le mot de passe';

  @override
  String get weWillSendCode =>
      'Nous allons envoyer un code sur votre téléphone.';

  @override
  String get enterCodeAndNewPassword =>
      'Entrez le code reçu et choisissez un nouveau mot de passe.';

  @override
  String get sendCode => 'Envoyer le code';

  @override
  String get sixDigitCode => 'Code à 6 chiffres';

  @override
  String get enterTheCode => 'Entrez le code à 6 chiffres.';

  @override
  String get newPassword => 'Nouveau mot de passe';

  @override
  String get passwordChanged => 'Votre mot de passe a été changé.';

  @override
  String get oneLastStep => 'Dernière étape';

  @override
  String get addYourPhoneWhy =>
      'Les commandes et les récompenses suivent votre numéro de téléphone. Nous le confirmerons par SMS.';

  @override
  String get home => 'Accueil';

  @override
  String get menu => 'Menu';

  @override
  String get orders => 'Commandes';

  @override
  String get rewards => 'Récompenses';

  @override
  String get profile => 'Profil';

  @override
  String hello(String name) {
    return 'Bonjour, $name';
  }

  @override
  String get coffeeLover => 'Amateur de café';

  @override
  String get scanToOrder => 'Scanner pour commander';

  @override
  String get scanToOrderHint =>
      'Scannez le code QR d\'un point de vente LUTIANO.';

  @override
  String get findASalesPoint => 'Trouver un point de vente';

  @override
  String get recentSalesPoints => 'Points de vente récents';

  @override
  String get categories => 'Catégories';

  @override
  String get popularDrinks => 'Boissons populaires';

  @override
  String get orderAgain => 'Recommander';

  @override
  String get popularHere => 'Populaire ici';

  @override
  String get seeAll => 'Voir tout';

  @override
  String get cart => 'Panier';

  @override
  String get searchMenu => 'Rechercher dans le menu…';

  @override
  String get noProductsFound => 'Rien trouvé';

  @override
  String get tryAnotherSearch => 'Essayez une autre recherche ou catégorie.';

  @override
  String get chooseSalesPointHint =>
      'Choisissez un point de vente pour voir ce qui est disponible et commander.';

  @override
  String orderingFrom(String name) {
    return 'Commande chez $name';
  }

  @override
  String get choose => 'Choisir';

  @override
  String get change => 'Changer';

  @override
  String fromPrice(String price) {
    return 'à partir de $price';
  }

  @override
  String get unavailableHere =>
      'Non disponible à ce point de vente pour le moment.';

  @override
  String get findWhereAvailable => 'Trouver un point de vente qui en a';

  @override
  String whereToFind(String name) {
    return 'Où trouver $name';
  }

  @override
  String noSalesPointHas(String name) {
    return 'Aucun point de vente n\'a $name pour le moment';
  }

  @override
  String get addToFavourites => 'Ajouter aux favoris';

  @override
  String get removeFromFavourites => 'Retirer des favoris';

  @override
  String get size => 'Taille';

  @override
  String get addOnsOptional => 'Suppléments (facultatif)';

  @override
  String get addOnDetails => 'Détails du supplément';

  @override
  String get goesWith => 'Disponible avec';

  @override
  String get noDrinksForAddOn =>
      'Aucune boisson ne propose ce supplément pour le moment.';

  @override
  String get addAddOn => 'Ajouter à la boisson';

  @override
  String get removeAddOn => 'Retirer de la boisson';

  @override
  String addToCartPrice(String price) {
    return 'Ajouter au panier ($price)';
  }

  @override
  String addedToCartMessage(String name) {
    return '$name a été ajouté à votre panier.';
  }

  @override
  String get continueShopping => 'Continuer mes achats';

  @override
  String viewCart(int count) {
    return 'Voir le panier ($count)';
  }

  @override
  String get yourCart => 'Votre panier';

  @override
  String get clear => 'Vider';

  @override
  String get cartEmpty => 'Votre panier est vide';

  @override
  String get cartEmptyMessage =>
      'Parcourez le menu et ajoutez votre café préféré.';

  @override
  String get browseMenu => 'Voir le menu';

  @override
  String get salesPoint => 'Point de vente';

  @override
  String get total => 'Total';

  @override
  String get proceedToCheckout => 'Passer la commande';

  @override
  String get favourites => 'Favoris';

  @override
  String get noFavourites => 'Aucun favori pour l\'instant';

  @override
  String get noFavouritesMessage =>
      'Touchez le cœur d\'un produit pour le garder ici.';

  @override
  String get salesPoints => 'Points de vente';

  @override
  String get searchSalesPoints => 'Rechercher un point de vente…';

  @override
  String get noSalesPoints => 'Aucun point de vente trouvé';

  @override
  String get pointAtQr =>
      'Pointez la caméra vers le code QR du point de vente.';

  @override
  String get enterCodeManually => 'Saisir le code';

  @override
  String get salesPointCodeHint => 'Code (LUTIANO:OP:…)';

  @override
  String get cancel => 'Annuler';

  @override
  String get continueLabel => 'Continuer';

  @override
  String get cameraUnavailable =>
      'La caméra n\'est pas disponible. Vous pouvez saisir le code.';

  @override
  String get codeNotRecognised => 'Ce code n\'est pas reconnu.';

  @override
  String get openNow => 'Ouvert';

  @override
  String get closedNow => 'Fermé';

  @override
  String get nearby => 'À proximité';

  @override
  String get cafe => 'Café';

  @override
  String get restaurant => 'Restaurant';

  @override
  String get otherType => 'Autre';

  @override
  String get allTypes => 'Tous';

  @override
  String get filters => 'Filtres';

  @override
  String get sortBy => 'Trier par';

  @override
  String get sortNearest => 'Plus proche';

  @override
  String get sortName => 'Nom';

  @override
  String get showOnMap => 'Carte';

  @override
  String get nearbySalesPoints => 'Points de vente proches';

  @override
  String resultsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count résultats',
      one: '$count résultat',
    );
    return '$_temp0';
  }

  @override
  String walkMinutes(int minutes) {
    return '≈ $minutes min';
  }

  @override
  String opensAt(String time) {
    return 'Ouvre à $time';
  }

  @override
  String closedOpensAt(String time) {
    return 'Fermé · Ouvre à $time';
  }

  @override
  String opensOnAt(String day, String time) {
    return 'Ouvre $day à $time';
  }

  @override
  String get locationNeededTitle => 'Autorisation de localisation requise';

  @override
  String get locationNeededBody =>
      'Autorisez la localisation pour voir les points de vente près de vous, du plus proche au plus loin.';

  @override
  String get allowLocation => 'Autoriser la localisation';

  @override
  String get openSettings => 'Ouvrir les réglages';

  @override
  String get noInternetTitle => 'Pas de connexion internet';

  @override
  String get noInternetBody => 'Vérifiez votre connexion et réessayez.';

  @override
  String get tryAgain => 'Réessayer';

  @override
  String get showResults => 'Afficher les résultats';

  @override
  String get reset => 'Réinitialiser';

  @override
  String get menuSection => 'Menu';

  @override
  String get myLocation => 'Ma position';

  @override
  String get nearbyNeedsLocation =>
      'Autorisez la localisation pour trier par distance.';

  @override
  String get openingHours => 'Horaires d\'ouverture';

  @override
  String get paymentMethods => 'Paiements acceptés';

  @override
  String get cashAtSalesPoint => 'Espèces au point de vente';

  @override
  String get selectThisSalesPoint => 'Choisir ce point de vente';

  @override
  String get orderHere => 'Commander ici';

  @override
  String get typeFixed => 'Boutique';

  @override
  String get typeMobile => 'Barista mobile';

  @override
  String get typeMarket => 'Stand de marché';

  @override
  String get monday => 'Lundi';

  @override
  String get tuesday => 'Mardi';

  @override
  String get wednesday => 'Mercredi';

  @override
  String get thursday => 'Jeudi';

  @override
  String get friday => 'Vendredi';

  @override
  String get saturday => 'Samedi';

  @override
  String get sunday => 'Dimanche';

  @override
  String get accountDetails => 'Détails du compte';

  @override
  String get securityAndLogin => 'Sécurité et connexion';

  @override
  String get language => 'Langue';

  @override
  String get followPhone => 'Suivre le téléphone';

  @override
  String get aboutLutiano => 'À propos de LUTIANO';

  @override
  String get termsOfUse => 'Conditions d\'utilisation';

  @override
  String get privacyPolicy => 'Politique de confidentialité';

  @override
  String get licenses => 'Licences';

  @override
  String versionValue(String version) {
    return 'Version $version';
  }

  @override
  String get logOut => 'Se déconnecter';

  @override
  String get logOutQuestion => 'Se déconnecter ?';

  @override
  String get logOutConfirm =>
      'Voulez-vous vraiment vous déconnecter de votre compte ?';

  @override
  String get profileSaved => 'Profil enregistré.';

  @override
  String get saveChanges => 'Enregistrer';

  @override
  String get save => 'Enregistrer';

  @override
  String get changePhoneNumber => 'Changer de numéro';

  @override
  String get newPhoneNumber => 'Nouveau numéro';

  @override
  String get receiveOffers => 'Recevoir les offres';

  @override
  String get receiveOffersHint =>
      'Nouveautés, offres et campagnes par notification.';

  @override
  String get changePassword => 'Changer le mot de passe';

  @override
  String get setPassword => 'Définir un mot de passe';

  @override
  String get currentPassword => 'Mot de passe actuel';

  @override
  String get newPasswordMin => 'Nouveau mot de passe (10 caractères min.)';

  @override
  String get twoStepVerification => 'Vérification en deux étapes';

  @override
  String get twoStepHint => 'Demander un code SMS après votre mot de passe.';

  @override
  String get twoStepNeedsPassword => 'Définissez d\'abord un mot de passe.';

  @override
  String get settingSaved => 'Réglage enregistré.';

  @override
  String get signOutOtherDevices => 'Déconnecter les autres appareils';

  @override
  String get signedOutEverywhere => 'Les autres appareils ont été déconnectés.';

  @override
  String get deleteAccount => 'Supprimer le compte';

  @override
  String get deleteAccountQuestion => 'Supprimer votre compte ?';

  @override
  String get deleteAccountWarning =>
      'Vos informations personnelles sont supprimées et vous êtes déconnecté. Cette action est irréversible.';

  @override
  String get checkout => 'Commande';

  @override
  String get orderReview => 'Récapitulatif';

  @override
  String get totalToPay => 'Total à payer';

  @override
  String get paymentMethod => 'Mode de paiement';

  @override
  String get payAtTheCounter => 'Payez au retrait de votre commande';

  @override
  String get comingSoon => 'Bientôt disponible';

  @override
  String get noteForTheSeller => 'Note pour le vendeur';

  @override
  String get noteHint => 'ex. moins de sucre, très chaud';

  @override
  String get confirmedBySeller =>
      'Votre commande est confirmée dès que le vendeur l\'accepte. Vous payez au point de vente.';

  @override
  String get placeOrder => 'Passer la commande';

  @override
  String get placingOrder => 'Envoi…';

  @override
  String get orderSent => 'Commande envoyée !';

  @override
  String get orderSentMessage =>
      'Votre commande a été envoyée au point de vente. Vous serez notifié à chaque étape.';

  @override
  String get orderNumber => 'Numéro de commande';

  @override
  String get viewOrderDetails => 'Voir la commande';

  @override
  String get myOrders => 'Mes commandes';

  @override
  String get filterPending => 'En cours';

  @override
  String get filterCompleted => 'Terminées';

  @override
  String get filterCancelled => 'Annulées';

  @override
  String get orderWaitingForSeller => 'En attente du vendeur';

  @override
  String get orderPreparing => 'En préparation';

  @override
  String get orderCollectedStatus => 'Récupérée';

  @override
  String get trackYourOrders => 'Suivez et gérez vos commandes';

  @override
  String get searchOrders => 'Rechercher une commande';

  @override
  String get noMatchingOrders =>
      'Aucune commande ne correspond à votre recherche.';

  @override
  String get noOrdersYet => 'Aucune commande';

  @override
  String get noOrdersMessage =>
      'Vous n\'avez pas encore passé de commande. Parcourez le menu et commandez votre café préféré.';

  @override
  String get orderDetails => 'Détails de la commande';

  @override
  String get items => 'Articles';

  @override
  String get orderTracking => 'Suivi de la commande';

  @override
  String acceptCountdown(String time) {
    return 'Le vendeur doit accepter dans $time, sinon la commande est annulée.';
  }

  @override
  String get pickupCodeTitle => 'Votre code de retrait';

  @override
  String get pickupCodeHint =>
      'Montrez ce code au comptoir pour récupérer votre commande.';

  @override
  String get viewReceipt => 'Voir le reçu';

  @override
  String get preparingReceipt => 'Préparation du reçu…';

  @override
  String get buyAgain => 'Commander à nouveau';

  @override
  String get cancelOrder => 'Annuler la commande';

  @override
  String get cancelOrderQuestion => 'Annuler cette commande ?';

  @override
  String get cancelOrderMessage =>
      'Le point de vente ne l\'a pas encore acceptée, vous pouvez donc l\'annuler maintenant.';

  @override
  String get keepOrder => 'Garder la commande';

  @override
  String get nothingToReorder =>
      'Aucun de ces articles ne peut être commandé pour le moment.';

  @override
  String get someItemsUnavailable =>
      'Certains articles ne sont plus disponibles et ont été retirés.';

  @override
  String get orderPlaced => 'Commande envoyée';

  @override
  String get orderBeingPrepared => 'En préparation';

  @override
  String get orderReadyStatus => 'Prête';

  @override
  String get orderCompleted => 'Terminée';

  @override
  String get orderDeclined => 'Refusée';

  @override
  String get orderCancelledStatus => 'Annulée';

  @override
  String get orderExpired => 'Expirée';

  @override
  String get stepPlaced => 'Votre commande a été reçue.';

  @override
  String get stepAccepted => 'Le point de vente l\'a acceptée et la prépare.';

  @override
  String get stepReady => 'Votre commande est prête à être récupérée.';

  @override
  String get stepCompleted => 'Remise et payée. Merci !';

  @override
  String get stepDeclined =>
      'Le point de vente n\'a pas pu accepter cette commande.';

  @override
  String get stepCancelled => 'Cette commande a été annulée.';

  @override
  String get stepExpired =>
      'Personne n\'a pris en charge cette commande à temps.';

  @override
  String get yourPointsBalance => 'Votre solde de points';

  @override
  String pointsValue(int points) {
    return '$points pts';
  }

  @override
  String get pts => 'pts';

  @override
  String get noPointsYet => 'Pas encore de points';

  @override
  String get noPointsYetMessage =>
      'Passez une commande ou montrez votre QR fidélité en point de vente pour gagner des points.';

  @override
  String pointsExpiringSoon(int points, int days) {
    return '$points pts expirent dans $days jours';
  }

  @override
  String membershipTier(String tier) {
    return 'Membre $tier';
  }

  @override
  String spendToReachTier(String amount, String tier) {
    return 'Dépensez encore $amount cette année pour atteindre $tier';
  }

  @override
  String get topTierReached =>
      'Vous avez atteint le niveau le plus haut. Merci !';

  @override
  String get showMyLoyaltyQr => 'Afficher mon QR fidélité';

  @override
  String get myLoyaltyQr => 'Mon QR fidélité';

  @override
  String get loyaltyQrHint =>
      'Montrez ce code au vendeur quand vous payez en boutique, pour que l\'achat vous rapporte des points.';

  @override
  String get rewardsCatalogue => 'Catalogue de récompenses';

  @override
  String get myRewards => 'Mes récompenses';

  @override
  String rewardsReady(int count) {
    return '$count prête(s) à l\'emploi';
  }

  @override
  String get pointsHistory => 'Historique des points';

  @override
  String get membershipTiers => 'Niveaux de membre';

  @override
  String get howPointsWork => 'Comment fonctionnent les points';

  @override
  String get noRewards => 'Aucune récompense';

  @override
  String get noRewardsMessage => 'Les nouvelles récompenses apparaîtront ici.';

  @override
  String get blockedMinPoints => 'Il vous faut plus de points pour échanger.';

  @override
  String get blockedNotEnough => 'Pas encore assez de points.';

  @override
  String blockedPurchases(int count) {
    return 'Nécessite au moins $count achats.';
  }

  @override
  String get blockedSpend => 'Nécessite plus de dépenses cumulées.';

  @override
  String redeemCost(int points) {
    return 'Coûte $points points';
  }

  @override
  String get redeemHint =>
      'La récompense va dans votre portefeuille. Montrez son QR code au vendeur pour la recevoir.';

  @override
  String get confirmRedemption => 'Échanger';

  @override
  String get rewardRedeemed => 'Récompense obtenue !';

  @override
  String get myReward => 'Ma récompense';

  @override
  String get rewardQr => 'QR code de la récompense';

  @override
  String get showThisToSeller => 'Montrez ce code au vendeur.';

  @override
  String validUntilDate(String date) {
    return 'Valable jusqu\'au $date';
  }

  @override
  String rewardUsedOn(String date) {
    return 'Utilisée le $date';
  }

  @override
  String get rewardExpiredMessage =>
      'Cette récompense a expiré ou n\'est plus valable.';

  @override
  String get stateAvailable => 'Disponible';

  @override
  String get stateUsed => 'Utilisée';

  @override
  String get stateExpired => 'Expirée';

  @override
  String get noRewardsHere => 'Rien ici';

  @override
  String get noRewardsHereMessage =>
      'Les récompenses que vous échangez apparaissent ici.';

  @override
  String get typeEarned => 'Gagnés';

  @override
  String get typeUsed => 'Utilisés';

  @override
  String get pointsEarned => 'Points gagnés';

  @override
  String get pointsUsed => 'Points utilisés';

  @override
  String get pointsExpired => 'Points expirés';

  @override
  String get pointsReturned => 'Points rendus';

  @override
  String get pointsAdjusted => 'Points ajustés';

  @override
  String get tiersHint =>
      'Votre niveau suit ce que vous avez dépensé sur les 12 derniers mois.';

  @override
  String get currentTier => 'Actuel';

  @override
  String get startingTier => 'Niveau de départ';

  @override
  String tierNeeds(String amount) {
    return 'Dépensez $amount par an';
  }

  @override
  String tierEarns(int percent) {
    return 'Gagnez $percent % des points de base';
  }

  @override
  String get earnPoints => 'Gagner des points';

  @override
  String earnRule(int points, String amount) {
    return 'Gagnez $points points pour chaque tranche de $amount dépensée.';
  }

  @override
  String get usePoints => 'Utiliser les points';

  @override
  String useRule(int points) {
    return 'Échangez des récompenses à partir de $points points.';
  }

  @override
  String get pointsValidity => 'Validité';

  @override
  String validityRule(int months) {
    return 'Les points sont valables $months mois à partir du jour où ils sont gagnés.';
  }

  @override
  String get currentPromotions => 'Promotions en cours';

  @override
  String get pointsEstimate => 'Estimation des points';

  @override
  String get purchaseAmount => 'Montant de l\'achat';

  @override
  String get calculate => 'Calculer';

  @override
  String get estimatedPoints => 'Points estimés';

  @override
  String get estimateNote =>
      'Les points réellement gagnés suivent les règles et promotions au moment de l\'achat.';

  @override
  String get notifications => 'Notifications';

  @override
  String get markAllRead => 'Tout marquer comme lu';

  @override
  String get notificationSettings => 'Paramètres de notification';

  @override
  String get noNotifications => 'Aucune notification';

  @override
  String get noNotificationsMessage =>
      'Les nouvelles de vos commandes, récompenses et offres apparaissent ici.';

  @override
  String get close => 'Fermer';

  @override
  String get catOrders => 'Commandes';

  @override
  String get catLoyalty => 'Fidélité et récompenses';

  @override
  String get catPromotions => 'Promotions et offres';

  @override
  String get catSystem => 'Système et actualités';

  @override
  String get alwaysOn => 'Toujours activé';

  @override
  String get pushOnPhone => 'Notifications push sur ce téléphone';

  @override
  String get pushNotOnThisPhone =>
      'Les notifications push ne sont pas configurées sur ce téléphone : les messages arrivent seulement dans l\'application.';

  @override
  String get hintLoyalty => 'Points, niveau, récompenses';

  @override
  String get hintPromotions => 'Nouveaux produits, réductions, campagnes';

  @override
  String get hintSystem => 'Mises à jour et annonces';

  @override
  String get ntOrderAccepted => 'Commande acceptée';

  @override
  String get ntOrderDeclined => 'Commande refusée';

  @override
  String get ntOrderReady => 'Commande prête';

  @override
  String get ntOrderComplete => 'Commande terminée';

  @override
  String get ntOrderCancelled => 'Commande annulée';

  @override
  String get ntOrderExpired => 'Commande expirée';

  @override
  String get ntRewardRedeemed => 'Récompense obtenue';

  @override
  String get ntRewardUsed => 'Récompense utilisée';

  @override
  String get ntRewardExpired => 'Récompense expirée';

  @override
  String get ntSupportReply => 'Réponse du support';

  @override
  String get ntLutiano => 'LUTIANO';

  @override
  String get helpAndSupport => 'Aide et assistance';

  @override
  String get contactSupport => 'Contacter l\'assistance';

  @override
  String get myRequests => 'Mes demandes';

  @override
  String get faq => 'Questions fréquentes';

  @override
  String get supportRequest => 'Demande d\'assistance';

  @override
  String get teamReply => 'Réponse de l\'équipe';

  @override
  String get noReplyYet =>
      'L\'équipe n\'a pas encore répondu. Vous serez notifié.';

  @override
  String get noRequests => 'Aucune demande';

  @override
  String get noRequestsMessage => 'Vos demandes à l\'équipe apparaissent ici.';

  @override
  String get requestSent => 'Demande envoyée.';

  @override
  String get requestCategory => 'De quoi s\'agit-il ?';

  @override
  String get requestTitle => 'Titre';

  @override
  String get requestDescription => 'Décrivez le problème ou la question';

  @override
  String get enterATitle => 'Entrez un titre court.';

  @override
  String get describeTheProblem => 'Dites-nous-en un peu plus.';

  @override
  String get addPhotoOptional => 'Ajouter une photo (facultatif)';

  @override
  String get submitRequest => 'Envoyer la demande';

  @override
  String get reqOrder => 'Commande et paiement';

  @override
  String get reqRewards => 'Points et récompenses';

  @override
  String get reqAccount => 'Mon compte';

  @override
  String get reqIssue => 'Signaler un problème';

  @override
  String get reqQuestion => 'Une question';

  @override
  String get reqIdea => 'Suggérer une amélioration';

  @override
  String get reqOpen => 'Ouverte';

  @override
  String get reqInProgress => 'En cours';

  @override
  String get reqResolved => 'Résolue';

  @override
  String get faqQ1 => 'Comment commander ?';

  @override
  String get faqA1 =>
      'Choisissez un point de vente (scannez son code QR ou choisissez-le dans la liste), ajoutez des produits au panier et passez votre commande. Un vendeur l\'accepte et vous payez en espèces au retrait.';

  @override
  String get faqQ2 => 'Comment gagner des points ?';

  @override
  String get faqA2 =>
      'Montrez votre code QR fidélité au vendeur quand vous payez, ou commandez dans l\'application. Les points sont ajoutés à la remise de la commande.';

  @override
  String get faqQ3 => 'Comment utiliser une récompense ?';

  @override
  String get faqA3 =>
      'Échangez-la dans l\'onglet Récompenses, puis montrez son code QR au vendeur au point de vente.';

  @override
  String get faqQ4 => 'Puis-je annuler une commande ?';

  @override
  String get faqA4 =>
      'Oui, tant que le point de vente ne l\'a pas acceptée. Ensuite, contactez le point de vente ou écrivez à l\'assistance.';

  @override
  String get faqQ5 => 'J\'ai oublié mon mot de passe.';

  @override
  String get faqA5 =>
      'Sur l\'écran de connexion, choisissez Mot de passe oublié, ou connectez-vous avec un code envoyé sur votre téléphone.';

  @override
  String get changeSalesPointTitle => 'Changer de point de vente ?';

  @override
  String changeSalesPointMessage(String from, String to) {
    return 'Votre panier est pour $from. Commander à $to le videra, car les prix et les disponibilités peuvent différer.';
  }

  @override
  String keepCurrentSalesPoint(String from) {
    return 'Garder $from';
  }

  @override
  String get changeSalesPointAction => 'Changer de point de vente';

  @override
  String get signInToContinue => 'Connectez-vous pour continuer';

  @override
  String get signInToContinueMessage =>
      'Vos commandes, récompenses et profil sont liés à votre compte.';

  @override
  String get signInToPlaceOrder => 'Connectez-vous pour commander';

  @override
  String get signInToSaveFavourites =>
      'Connectez-vous pour enregistrer vos favoris';

  @override
  String get welcomeGuest => 'Bienvenue chez LUTIANO';

  @override
  String get pageUnavailable =>
      'La page n\'a pas pu être ouverte. Réessayez plus tard.';

  @override
  String get earnLoyaltyPoints => 'Gagner des points fidélité';

  @override
  String get loyaltyCardHint => 'Appuyez pour afficher votre QR code';

  @override
  String get chooseSizeToAdd => 'Choisissez une taille';

  @override
  String get checkoutPickupAt => 'À retirer à';

  @override
  String get checkoutChooseSalesPoint => 'Choisissez où retirer votre commande';

  @override
  String aboutPointsEarned(int points) {
    return 'Environ $points pts avec cette commande';
  }

  @override
  String get onboardingSkip => 'Passer';

  @override
  String get onboardingNext => 'Suivant';

  @override
  String get onboardingBack => 'Retour';

  @override
  String get startShopping => 'Commencer mes achats';

  @override
  String get onboarding1Title => 'Votre café préféré, tout près';

  @override
  String get onboarding1Body =>
      'Découvrez les boissons et douceurs des points de vente LUTIANO autour de vous.';

  @override
  String get onboarding2Title => 'Commandez en quelques gestes';

  @override
  String get onboarding2Body =>
      'Choisissez, commandez et récupérez au comptoir. Pas besoin de compte pour commencer.';

  @override
  String get onboarding3Title => 'Récompensé à chaque achat';

  @override
  String get onboarding3Body =>
      'Gagnez des points à chaque commande et échangez-les contre des douceurs.';

  @override
  String onboardingPage(int current, int total) {
    return 'Page $current sur $total';
  }

  @override
  String get viewIntroduction => 'Revoir la présentation';

  @override
  String get codeSignInHint =>
      'Nous vous envoyons un code à 6 chiffres par SMS. Pas besoin de mot de passe.';

  @override
  String get usePasswordInstead => 'Utiliser mon mot de passe';

  @override
  String get useCodeInstead => 'Recevoir plutôt un code par SMS';

  @override
  String get signUpHint =>
      'Seulement votre nom et votre numéro. Vous pourrez ajouter un e-mail et un mot de passe plus tard.';

  @override
  String get guestOrdersTitle => 'Suivez vos commandes';

  @override
  String get guestOrdersBody =>
      'Connectez-vous pour suivre chaque commande en direct, la récupérer avec votre code de retrait et recommander en un geste.';

  @override
  String get guestRewardsTitle => 'Gagnez des points à chaque commande';

  @override
  String get guestRewardsBody =>
      'Connectez-vous pour cumuler des points, monter de niveau et les échanger contre des douceurs.';

  @override
  String get guestProfileTitle => 'Votre compte LUTIANO';

  @override
  String get guestProfileBody =>
      'Connectez-vous avec votre numéro de téléphone pour garder vos favoris, commandes et récompenses.';

  @override
  String get yourPoints => 'Vos points';

  @override
  String get pointsCardHint =>
      'Continuez à commander pour gagner plus de récompenses.';

  @override
  String get orderInProgress => 'Votre commande en cours';

  @override
  String get searchProducts => 'Rechercher boissons et douceurs…';

  @override
  String get recentSearches => 'Recherches récentes';

  @override
  String profileComplete(int percent) {
    return 'Votre profil est complet à $percent %';
  }

  @override
  String get profileCompleteHint =>
      'Ajoutez les informations manquantes pour profiter pleinement de votre compte.';

  @override
  String get stepPhone => 'Numéro de téléphone';

  @override
  String get stepName => 'Nom';

  @override
  String get stepEmail => 'E-mail';

  @override
  String get stepPhoto => 'Photo';

  @override
  String get stepBirthDate => 'Date de naissance';

  @override
  String get changePhoto => 'Changer la photo';

  @override
  String get photoUpdated => 'Photo mise à jour.';

  @override
  String get fileTooBig => 'Cette image est trop lourde (10 Mo au maximum).';

  @override
  String get birthDateOptional => 'Date de naissance (facultatif)';

  @override
  String get addonRequiredTag => 'Obligatoire';

  @override
  String get addonOptionalTag => 'Facultatif';

  @override
  String addonChooseExactly(int count) {
    return 'Choisir $count';
  }

  @override
  String addonAtLeast(int count) {
    return 'Au moins $count';
  }

  @override
  String addonUpTo(int count) {
    return 'Jusqu’à $count';
  }

  @override
  String addonRange(int min, int max) {
    return 'Choisir de $min à $max';
  }

  @override
  String get addonNoLimit => 'Sans limite';

  @override
  String addonChooseInGroup(String group) {
    return 'Choisissez une option dans $group';
  }

  @override
  String addonGroupFull(int max, String group) {
    return 'Choisissez jusqu’à $max dans $group';
  }

  @override
  String addonsSummary(String names, String price) {
    return '$names (+$price)';
  }
}
