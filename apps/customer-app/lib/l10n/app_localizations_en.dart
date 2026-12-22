// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'LUTIANO';

  @override
  String get coffee => 'Coffee';

  @override
  String get tagline => 'Premium coffee, closer to you.';

  @override
  String get logIn => 'Log In';

  @override
  String get signUp => 'Sign Up';

  @override
  String get noAccount => 'Don\'t have an account?';

  @override
  String get logInToYourAccount => 'Log In to Your Account';

  @override
  String get accessYourOrders => 'Access your orders, rewards and more.';

  @override
  String get sessionEnded => 'Your session ended. Please log in again.';

  @override
  String get phoneNumber => 'Phone number';

  @override
  String get enterValidPhone =>
      'Enter a Cameroonian mobile number (6XX XXX XXX).';

  @override
  String get password => 'Password';

  @override
  String get enterYourPassword => 'Enter your password.';

  @override
  String get passwordTooShort => 'Use at least 10 characters.';

  @override
  String get passwordsDoNotMatch => 'The passwords do not match.';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';

  @override
  String get signingIn => 'Logging in…';

  @override
  String get sendMeACode => 'Send me a code';

  @override
  String get forgotPassword => 'Forgot password?';

  @override
  String get or => 'or';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get continueWithApple => 'Continue with Apple';

  @override
  String get createYourAccount => 'Create Your Account';

  @override
  String get fullName => 'Full name';

  @override
  String get firstName => 'First name';

  @override
  String get checkoutSignInTitle => 'Confirm your number';

  @override
  String get checkoutSignInMessage =>
      'We will send a code by SMS. Once it is confirmed, your order is placed on your account.';

  @override
  String get enterYourName => 'Enter your name.';

  @override
  String get emailOptional => 'Email (optional)';

  @override
  String get enterValidEmail => 'Enter a valid email address.';

  @override
  String get iAgreeTo => 'I agree to the';

  @override
  String get and => 'and';

  @override
  String get iAgreeToTermsAndPrivacy =>
      'I agree to the Terms of Use and the Privacy Policy';

  @override
  String get acceptTermsToContinue => 'Accept the terms to continue.';

  @override
  String get createAccount => 'Create Account';

  @override
  String get pleaseWait => 'Please wait…';

  @override
  String get verifyAccount => 'Verify Account';

  @override
  String get verifyYourPhone => 'Verify Your Phone';

  @override
  String enterCodeSentTo(String phone) {
    return 'Enter the 6-digit code we sent to $phone.';
  }

  @override
  String get verify => 'Verify';

  @override
  String get verifying => 'Verifying…';

  @override
  String get resendCode => 'Resend code';

  @override
  String resendIn(int seconds) {
    return 'Resend code in ${seconds}s';
  }

  @override
  String get codeSent => 'A new code was sent.';

  @override
  String get resetPassword => 'Reset Password';

  @override
  String get weWillSendCode => 'We will send a code to your phone.';

  @override
  String get enterCodeAndNewPassword =>
      'Enter the code we sent and choose a new password.';

  @override
  String get sendCode => 'Send code';

  @override
  String get sixDigitCode => '6-digit code';

  @override
  String get enterTheCode => 'Enter the 6-digit code.';

  @override
  String get newPassword => 'New password';

  @override
  String get passwordChanged => 'Your password was changed.';

  @override
  String get oneLastStep => 'One Last Step';

  @override
  String get addYourPhoneWhy =>
      'Orders and rewards go with your phone number. We will confirm it by SMS.';

  @override
  String get home => 'Home';

  @override
  String get menu => 'Menu';

  @override
  String get orders => 'Orders';

  @override
  String get rewards => 'Rewards';

  @override
  String get profile => 'Profile';

  @override
  String hello(String name) {
    return 'Hello, $name';
  }

  @override
  String get coffeeLover => 'Coffee lover';

  @override
  String get scanToOrder => 'Scan to Order';

  @override
  String get scanToOrderHint => 'Scan the QR code at a LUTIANO sales point.';

  @override
  String get findASalesPoint => 'Find a sales point';

  @override
  String get recentSalesPoints => 'Recent sales points';

  @override
  String get categories => 'Categories';

  @override
  String get popularDrinks => 'Popular Drinks';

  @override
  String get orderAgain => 'Order again';

  @override
  String get popularHere => 'Popular here';

  @override
  String get seeAll => 'See all';

  @override
  String get cart => 'Cart';

  @override
  String get searchMenu => 'Search the menu…';

  @override
  String get noProductsFound => 'Nothing found';

  @override
  String get tryAnotherSearch => 'Try another search or category.';

  @override
  String get chooseSalesPointHint =>
      'Choose a sales point to see what is available and order.';

  @override
  String orderingFrom(String name) {
    return 'Ordering from $name';
  }

  @override
  String get choose => 'Choose';

  @override
  String get change => 'Change';

  @override
  String fromPrice(String price) {
    return 'from $price';
  }

  @override
  String get unavailableHere => 'Not available at this sales point right now.';

  @override
  String get findWhereAvailable => 'Find a sales point that has it';

  @override
  String whereToFind(String name) {
    return 'Where to find $name';
  }

  @override
  String noSalesPointHas(String name) {
    return 'No sales point has $name right now';
  }

  @override
  String get addToFavourites => 'Add to favourites';

  @override
  String get removeFromFavourites => 'Remove from favourites';

  @override
  String get size => 'Size';

  @override
  String get addOnsOptional => 'Add-ons (optional)';

  @override
  String get addOnDetails => 'Add-on details';

  @override
  String get goesWith => 'Available with';

  @override
  String get noDrinksForAddOn => 'No drinks offer this add-on right now.';

  @override
  String get addAddOn => 'Add to drink';

  @override
  String get removeAddOn => 'Remove from drink';

  @override
  String addToCartPrice(String price) {
    return 'Add to Cart ($price)';
  }

  @override
  String addedToCartMessage(String name) {
    return '$name was added to your cart.';
  }

  @override
  String get continueShopping => 'Continue shopping';

  @override
  String viewCart(int count) {
    return 'View cart ($count)';
  }

  @override
  String get yourCart => 'Your Cart';

  @override
  String get clear => 'Clear';

  @override
  String get cartEmpty => 'Your cart is empty';

  @override
  String get cartEmptyMessage =>
      'Browse the menu and add your favourite coffee.';

  @override
  String get browseMenu => 'Browse Menu';

  @override
  String get salesPoint => 'Sales point';

  @override
  String get total => 'Total';

  @override
  String get proceedToCheckout => 'Proceed to Checkout';

  @override
  String get favourites => 'Favourites';

  @override
  String get noFavourites => 'No favourites yet';

  @override
  String get noFavouritesMessage =>
      'Tap the heart on a product to keep it here.';

  @override
  String get salesPoints => 'Sales Points';

  @override
  String get searchSalesPoints => 'Search sales points…';

  @override
  String get noSalesPoints => 'No sales points found';

  @override
  String get pointAtQr => 'Point the camera at the sales point\'s QR code.';

  @override
  String get enterCodeManually => 'Enter code manually';

  @override
  String get salesPointCodeHint => 'Code (LUTIANO:OP:…)';

  @override
  String get cancel => 'Cancel';

  @override
  String get continueLabel => 'Continue';

  @override
  String get cameraUnavailable =>
      'The camera is not available. You can enter the code instead.';

  @override
  String get codeNotRecognised => 'This code was not recognised.';

  @override
  String get openNow => 'Open now';

  @override
  String get closedNow => 'Closed now';

  @override
  String get nearby => 'Nearby';

  @override
  String get cafe => 'Café';

  @override
  String get restaurant => 'Restaurant';

  @override
  String get otherType => 'Other';

  @override
  String get allTypes => 'All';

  @override
  String get filters => 'Filters';

  @override
  String get sortBy => 'Sort by';

  @override
  String get sortNearest => 'Nearest';

  @override
  String get sortName => 'Name';

  @override
  String get showOnMap => 'Map';

  @override
  String get nearbySalesPoints => 'Nearby sales points';

  @override
  String resultsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count results',
      one: '1 result',
    );
    return '$_temp0';
  }

  @override
  String walkMinutes(int minutes) {
    return '≈ $minutes min';
  }

  @override
  String opensAt(String time) {
    return 'Opens at $time';
  }

  @override
  String closedOpensAt(String time) {
    return 'Closed · Opens at $time';
  }

  @override
  String opensOnAt(String day, String time) {
    return 'Opens $day at $time';
  }

  @override
  String get locationNeededTitle => 'Location permission needed';

  @override
  String get locationNeededBody =>
      'Allow location to see sales points near you, nearest first.';

  @override
  String get allowLocation => 'Allow location';

  @override
  String get openSettings => 'Open settings';

  @override
  String get noInternetTitle => 'No internet connection';

  @override
  String get noInternetBody => 'Check your connection and try again.';

  @override
  String get tryAgain => 'Try again';

  @override
  String get showResults => 'Show results';

  @override
  String get reset => 'Reset';

  @override
  String get menuSection => 'Menu';

  @override
  String get myLocation => 'My location';

  @override
  String get nearbyNeedsLocation => 'Allow location to sort by distance.';

  @override
  String get openingHours => 'Opening hours';

  @override
  String get paymentMethods => 'Accepted payments';

  @override
  String get cashAtSalesPoint => 'Cash at the sales point';

  @override
  String get selectThisSalesPoint => 'Select this sales point';

  @override
  String get orderHere => 'Order Here';

  @override
  String get typeFixed => 'Shop';

  @override
  String get typeMobile => 'Mobile barista';

  @override
  String get typeMarket => 'Market stand';

  @override
  String get monday => 'Monday';

  @override
  String get tuesday => 'Tuesday';

  @override
  String get wednesday => 'Wednesday';

  @override
  String get thursday => 'Thursday';

  @override
  String get friday => 'Friday';

  @override
  String get saturday => 'Saturday';

  @override
  String get sunday => 'Sunday';

  @override
  String get accountDetails => 'Account Details';

  @override
  String get securityAndLogin => 'Security & Login';

  @override
  String get language => 'Language';

  @override
  String get followPhone => 'Follow the phone';

  @override
  String get aboutLutiano => 'About LUTIANO';

  @override
  String get termsOfUse => 'Terms of Use';

  @override
  String get privacyPolicy => 'Privacy Policy';

  @override
  String get licenses => 'Licenses';

  @override
  String versionValue(String version) {
    return 'Version $version';
  }

  @override
  String get logOut => 'Log Out';

  @override
  String get logOutQuestion => 'Log out?';

  @override
  String get logOutConfirm =>
      'Are you sure you want to log out of your account?';

  @override
  String get profileSaved => 'Profile saved.';

  @override
  String get saveChanges => 'Save Changes';

  @override
  String get save => 'Save';

  @override
  String get changePhoneNumber => 'Change phone number';

  @override
  String get newPhoneNumber => 'New phone number';

  @override
  String get receiveOffers => 'Receive offers';

  @override
  String get receiveOffersHint => 'News, offers and campaigns by notification.';

  @override
  String get changePassword => 'Change password';

  @override
  String get setPassword => 'Set a password';

  @override
  String get currentPassword => 'Current password';

  @override
  String get newPasswordMin => 'New password (10+ characters)';

  @override
  String get twoStepVerification => 'Two-step verification';

  @override
  String get twoStepHint => 'Ask for an SMS code after your password.';

  @override
  String get twoStepNeedsPassword => 'Set a password first.';

  @override
  String get settingSaved => 'Setting saved.';

  @override
  String get signOutOtherDevices => 'Sign out of other devices';

  @override
  String get signedOutEverywhere => 'Other devices were signed out.';

  @override
  String get deleteAccount => 'Delete Account';

  @override
  String get deleteAccountQuestion => 'Delete your account?';

  @override
  String get deleteAccountWarning =>
      'Your personal details are removed and you are signed out. This cannot be undone.';

  @override
  String get checkout => 'Checkout';

  @override
  String get orderReview => 'Order review';

  @override
  String get totalToPay => 'Total to pay';

  @override
  String get paymentMethod => 'Payment method';

  @override
  String get payAtTheCounter => 'Pay when you collect your order';

  @override
  String get comingSoon => 'Coming soon';

  @override
  String get noteForTheSeller => 'Note for the seller';

  @override
  String get noteHint => 'e.g. less sugar, extra hot';

  @override
  String get confirmedBySeller =>
      'Your order is confirmed once the seller accepts it. You pay at the sales point.';

  @override
  String get placeOrder => 'Place Order';

  @override
  String get placingOrder => 'Sending…';

  @override
  String get orderSent => 'Order Placed!';

  @override
  String get orderSentMessage =>
      'Your order was sent to the sales point. You will be notified when it changes.';

  @override
  String get orderNumber => 'Order number';

  @override
  String get viewOrderDetails => 'View Order Details';

  @override
  String get myOrders => 'My Orders';

  @override
  String get filterPending => 'Pending';

  @override
  String get filterCompleted => 'Completed';

  @override
  String get filterCancelled => 'Cancelled';

  @override
  String get orderWaitingForSeller => 'Waiting for seller';

  @override
  String get orderPreparing => 'Preparing';

  @override
  String get orderCollectedStatus => 'Collected';

  @override
  String get trackYourOrders => 'Track and manage your orders';

  @override
  String get searchOrders => 'Search orders';

  @override
  String get noMatchingOrders => 'No orders match your search.';

  @override
  String get noOrdersYet => 'No orders yet';

  @override
  String get noOrdersMessage =>
      'You haven\'t placed any orders yet. Browse the menu and order your favourite coffee.';

  @override
  String get orderDetails => 'Order Details';

  @override
  String get items => 'Items';

  @override
  String get orderTracking => 'Order Tracking';

  @override
  String acceptCountdown(String time) {
    return 'The seller must accept within $time, or the order is cancelled.';
  }

  @override
  String get pickupCodeTitle => 'Your pickup code';

  @override
  String get pickupCodeHint =>
      'Show this code at the counter to collect your order.';

  @override
  String get viewReceipt => 'View Receipt';

  @override
  String get preparingReceipt => 'Preparing your receipt…';

  @override
  String get buyAgain => 'Buy Again';

  @override
  String get cancelOrder => 'Cancel Order';

  @override
  String get cancelOrderQuestion => 'Cancel this order?';

  @override
  String get cancelOrderMessage =>
      'The sales point has not accepted it yet, so you can cancel it now.';

  @override
  String get keepOrder => 'Keep Order';

  @override
  String get nothingToReorder =>
      'None of these items can be ordered right now.';

  @override
  String get someItemsUnavailable =>
      'Some items are no longer available and were left out.';

  @override
  String get orderPlaced => 'Order placed';

  @override
  String get orderBeingPrepared => 'Being prepared';

  @override
  String get orderReadyStatus => 'Ready';

  @override
  String get orderCompleted => 'Completed';

  @override
  String get orderDeclined => 'Declined';

  @override
  String get orderCancelledStatus => 'Cancelled';

  @override
  String get orderExpired => 'Expired';

  @override
  String get stepPlaced => 'Your order has been received.';

  @override
  String get stepAccepted => 'The sales point accepted it and is preparing it.';

  @override
  String get stepReady => 'Your order is ready to collect.';

  @override
  String get stepCompleted => 'Handed over and paid. Thank you!';

  @override
  String get stepDeclined => 'The sales point could not accept this order.';

  @override
  String get stepCancelled => 'This order was cancelled.';

  @override
  String get stepExpired => 'Nobody handled this order in time.';

  @override
  String get yourPointsBalance => 'Your points balance';

  @override
  String pointsValue(int points) {
    return '$points pts';
  }

  @override
  String get pts => 'pts';

  @override
  String get noPointsYet => 'No points yet';

  @override
  String get noPointsYetMessage =>
      'Place an order or show your loyalty QR at a sales point to start earning points.';

  @override
  String pointsExpiringSoon(int points, int days) {
    return '$points pts expire within $days days';
  }

  @override
  String membershipTier(String tier) {
    return '$tier Member';
  }

  @override
  String spendToReachTier(String amount, String tier) {
    return 'Spend $amount more this year to reach $tier';
  }

  @override
  String get topTierReached => 'You have reached the top tier. Thank you!';

  @override
  String get showMyLoyaltyQr => 'Show my loyalty QR';

  @override
  String get myLoyaltyQr => 'My Loyalty QR';

  @override
  String get loyaltyQrHint =>
      'Show this code to the seller when you pay in store, so the purchase earns points.';

  @override
  String get rewardsCatalogue => 'Rewards Catalogue';

  @override
  String get myRewards => 'My Rewards';

  @override
  String rewardsReady(int count) {
    return '$count ready to use';
  }

  @override
  String get pointsHistory => 'Points History';

  @override
  String get membershipTiers => 'Membership Tiers';

  @override
  String get howPointsWork => 'How Points Work';

  @override
  String get noRewards => 'No rewards yet';

  @override
  String get noRewardsMessage => 'New rewards will appear here.';

  @override
  String get blockedMinPoints => 'You need more points to redeem.';

  @override
  String get blockedNotEnough => 'Not enough points yet.';

  @override
  String blockedPurchases(int count) {
    return 'Needs at least $count purchases.';
  }

  @override
  String get blockedSpend => 'Needs more total spending.';

  @override
  String redeemCost(int points) {
    return 'Costs $points points';
  }

  @override
  String get redeemHint =>
      'The reward goes to your wallet. Show its QR code to the seller to get it.';

  @override
  String get confirmRedemption => 'Redeem';

  @override
  String get rewardRedeemed => 'Reward Redeemed!';

  @override
  String get myReward => 'My Reward';

  @override
  String get rewardQr => 'Reward QR code';

  @override
  String get showThisToSeller => 'Show this code to the seller.';

  @override
  String validUntilDate(String date) {
    return 'Valid until $date';
  }

  @override
  String rewardUsedOn(String date) {
    return 'Used $date';
  }

  @override
  String get rewardExpiredMessage =>
      'This reward has expired or is no longer valid.';

  @override
  String get stateAvailable => 'Available';

  @override
  String get stateUsed => 'Used';

  @override
  String get stateExpired => 'Expired';

  @override
  String get noRewardsHere => 'Nothing here';

  @override
  String get noRewardsHereMessage => 'Rewards you redeem appear here.';

  @override
  String get typeEarned => 'Earned';

  @override
  String get typeUsed => 'Used';

  @override
  String get pointsEarned => 'Points earned';

  @override
  String get pointsUsed => 'Points used';

  @override
  String get pointsExpired => 'Points expired';

  @override
  String get pointsReturned => 'Points returned';

  @override
  String get pointsAdjusted => 'Points adjusted';

  @override
  String get tiersHint =>
      'Your tier follows what you spent over the last 12 months.';

  @override
  String get currentTier => 'Current';

  @override
  String get startingTier => 'Where everyone starts';

  @override
  String tierNeeds(String amount) {
    return 'Spend $amount a year';
  }

  @override
  String tierEarns(int percent) {
    return 'Earn $percent% of the base points';
  }

  @override
  String get earnPoints => 'Earn points';

  @override
  String earnRule(int points, String amount) {
    return 'Get $points points for every $amount spent.';
  }

  @override
  String get usePoints => 'Use points';

  @override
  String useRule(int points) {
    return 'Redeem rewards from $points points.';
  }

  @override
  String get pointsValidity => 'Validity';

  @override
  String validityRule(int months) {
    return 'Points are valid for $months months from the day they are earned.';
  }

  @override
  String get currentPromotions => 'Current promotions';

  @override
  String get pointsEstimate => 'Points estimate';

  @override
  String get purchaseAmount => 'Purchase amount';

  @override
  String get calculate => 'Calculate';

  @override
  String get estimatedPoints => 'Estimated points';

  @override
  String get estimateNote =>
      'The points you actually earn follow the rules and promotions at the time of the purchase.';

  @override
  String get notifications => 'Notifications';

  @override
  String get markAllRead => 'Mark all as read';

  @override
  String get notificationSettings => 'Notification Settings';

  @override
  String get noNotifications => 'No notifications';

  @override
  String get noNotificationsMessage =>
      'Updates about your orders, rewards and offers appear here.';

  @override
  String get close => 'Close';

  @override
  String get catOrders => 'Orders';

  @override
  String get catLoyalty => 'Loyalty & Rewards';

  @override
  String get catPromotions => 'Promotions & Offers';

  @override
  String get catSystem => 'System & News';

  @override
  String get alwaysOn => 'Always on';

  @override
  String get pushOnPhone => 'Push on this phone';

  @override
  String get pushNotOnThisPhone =>
      'Push notifications are not set up on this phone, so messages arrive in the app only.';

  @override
  String get hintLoyalty => 'Points, tier updates, rewards';

  @override
  String get hintPromotions => 'New products, discounts, campaigns';

  @override
  String get hintSystem => 'App updates and announcements';

  @override
  String get ntOrderAccepted => 'Order accepted';

  @override
  String get ntOrderDeclined => 'Order declined';

  @override
  String get ntOrderReady => 'Order ready';

  @override
  String get ntOrderComplete => 'Order complete';

  @override
  String get ntOrderCancelled => 'Order cancelled';

  @override
  String get ntOrderExpired => 'Order expired';

  @override
  String get ntRewardRedeemed => 'Reward redeemed';

  @override
  String get ntRewardUsed => 'Reward used';

  @override
  String get ntRewardExpired => 'Reward expired';

  @override
  String get ntSupportReply => 'Support reply';

  @override
  String get ntLutiano => 'LUTIANO';

  @override
  String get helpAndSupport => 'Help & Support';

  @override
  String get contactSupport => 'Contact Support';

  @override
  String get myRequests => 'My Requests';

  @override
  String get faq => 'Frequently Asked Questions';

  @override
  String get supportRequest => 'Support Request';

  @override
  String get teamReply => 'Reply from the team';

  @override
  String get noReplyYet =>
      'The team has not replied yet. You will be notified.';

  @override
  String get noRequests => 'No requests';

  @override
  String get noRequestsMessage => 'Your requests to the team appear here.';

  @override
  String get requestSent => 'Request sent.';

  @override
  String get requestCategory => 'What is it about?';

  @override
  String get requestTitle => 'Title';

  @override
  String get requestDescription => 'Describe the problem or question';

  @override
  String get enterATitle => 'Enter a short title.';

  @override
  String get describeTheProblem => 'Tell us a little more.';

  @override
  String get addPhotoOptional => 'Add a photo (optional)';

  @override
  String get submitRequest => 'Send Request';

  @override
  String get reqOrder => 'Order & payment';

  @override
  String get reqRewards => 'Points & rewards';

  @override
  String get reqAccount => 'My account';

  @override
  String get reqIssue => 'Report an issue';

  @override
  String get reqQuestion => 'A question';

  @override
  String get reqIdea => 'Suggest an improvement';

  @override
  String get reqOpen => 'Open';

  @override
  String get reqInProgress => 'In progress';

  @override
  String get reqResolved => 'Resolved';

  @override
  String get faqQ1 => 'How do I order?';

  @override
  String get faqA1 =>
      'Choose a sales point (scan its QR code or pick it from the list), add products to your cart and place your order. A seller accepts it and you pay in cash when you collect it.';

  @override
  String get faqQ2 => 'How do I earn points?';

  @override
  String get faqA2 =>
      'Show your loyalty QR code to the seller when you pay, or order in the app. Points are added when the order is handed over.';

  @override
  String get faqQ3 => 'How do I use a reward?';

  @override
  String get faqA3 =>
      'Redeem it from the Rewards tab, then show its QR code to the seller at the sales point.';

  @override
  String get faqQ4 => 'Can I cancel an order?';

  @override
  String get faqA4 =>
      'Yes, while the sales point has not accepted it yet. After that, contact the sales point or write to support.';

  @override
  String get faqQ5 => 'I forgot my password.';

  @override
  String get faqA5 =>
      'On the log in screen choose Forgot password, or log in with a code sent to your phone.';

  @override
  String get changeSalesPointTitle => 'Change sales point?';

  @override
  String changeSalesPointMessage(String from, String to) {
    return 'Your cart is for $from. Ordering from $to empties it, because prices and availability can differ.';
  }

  @override
  String keepCurrentSalesPoint(String from) {
    return 'Keep $from';
  }

  @override
  String get changeSalesPointAction => 'Change location';

  @override
  String get signInToContinue => 'Sign in to continue';

  @override
  String get signInToContinueMessage =>
      'Your orders, rewards and profile are kept on your account.';

  @override
  String get signInToPlaceOrder => 'Sign in to place your order';

  @override
  String get signInToSaveFavourites => 'Sign in to save favourites';

  @override
  String get welcomeGuest => 'Welcome to LUTIANO';

  @override
  String get pageUnavailable =>
      'The page could not be opened. Please try again later.';

  @override
  String get earnLoyaltyPoints => 'Earn loyalty points';

  @override
  String get loyaltyCardHint => 'Tap to show your QR code';

  @override
  String get chooseSizeToAdd => 'Choose a size';

  @override
  String get checkoutPickupAt => 'Pick up at';

  @override
  String get checkoutChooseSalesPoint => 'Choose where to pick up your order';

  @override
  String aboutPointsEarned(int points) {
    return 'About $points pts with this order';
  }

  @override
  String get onboardingSkip => 'Skip';

  @override
  String get onboardingNext => 'Next';

  @override
  String get onboardingBack => 'Back';

  @override
  String get startShopping => 'Start shopping';

  @override
  String get onboarding1Title => 'Your favourite coffee, close by';

  @override
  String get onboarding1Body =>
      'Discover the drinks and treats of the LUTIANO sales points around you.';

  @override
  String get onboarding2Title => 'Order in a few taps';

  @override
  String get onboarding2Body =>
      'Choose, order and collect at the counter. No account needed to start.';

  @override
  String get onboarding3Title => 'Rewarded every time';

  @override
  String get onboarding3Body =>
      'Earn points on every order and swap them for treats.';

  @override
  String onboardingPage(int current, int total) {
    return 'Page $current of $total';
  }

  @override
  String get viewIntroduction => 'View the introduction';

  @override
  String get codeSignInHint =>
      'We\'ll text you a 6-digit code. No password needed.';

  @override
  String get usePasswordInstead => 'Use my password instead';

  @override
  String get useCodeInstead => 'Get a code by SMS instead';

  @override
  String get signUpHint =>
      'Just your name and number. You can add an email and a password later.';

  @override
  String get guestOrdersTitle => 'Follow your orders';

  @override
  String get guestOrdersBody =>
      'Sign in to follow each order live, collect it with your pickup code and order again in one tap.';

  @override
  String get guestRewardsTitle => 'Earn points on every order';

  @override
  String get guestRewardsBody =>
      'Sign in to collect points, move up the tiers and swap your points for treats.';

  @override
  String get guestProfileTitle => 'Your LUTIANO account';

  @override
  String get guestProfileBody =>
      'Sign in with your phone number to keep your favourites, orders and rewards.';

  @override
  String get yourPoints => 'Your points';

  @override
  String get pointsCardHint => 'Keep ordering to earn more rewards.';

  @override
  String get orderInProgress => 'Your order in progress';

  @override
  String get searchProducts => 'Search drinks and treats…';

  @override
  String get recentSearches => 'Recent searches';

  @override
  String profileComplete(int percent) {
    return 'Your profile is $percent% complete';
  }

  @override
  String get profileCompleteHint =>
      'Add the missing details to get the most from your account.';

  @override
  String get stepPhone => 'Phone number';

  @override
  String get stepName => 'Name';

  @override
  String get stepEmail => 'Email';

  @override
  String get stepPhoto => 'Photo';

  @override
  String get stepBirthDate => 'Birth date';

  @override
  String get changePhoto => 'Change photo';

  @override
  String get photoUpdated => 'Photo updated.';

  @override
  String get fileTooBig => 'This image is too large (10 MB at most).';

  @override
  String get birthDateOptional => 'Birth date (optional)';

  @override
  String get addonRequiredTag => 'Required';

  @override
  String get addonOptionalTag => 'Optional';

  @override
  String addonChooseExactly(int count) {
    return 'Choose $count';
  }

  @override
  String addonAtLeast(int count) {
    return 'At least $count';
  }

  @override
  String addonUpTo(int count) {
    return 'Up to $count';
  }

  @override
  String addonRange(int min, int max) {
    return 'Choose $min to $max';
  }

  @override
  String get addonNoLimit => 'No limit';

  @override
  String addonChooseInGroup(String group) {
    return 'Choose an option in $group';
  }

  @override
  String addonGroupFull(int max, String group) {
    return 'Choose up to $max in $group';
  }

  @override
  String addonsSummary(String names, String price) {
    return '$names (+$price)';
  }
}
