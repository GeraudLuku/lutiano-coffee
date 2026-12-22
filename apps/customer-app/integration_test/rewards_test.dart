import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:lutiano_core/lutiano_core.dart';

import 'support/journey.dart';

/// A new customer with points opens Rewards, redeems a reward and sees its QR (against a running local API with the demo data).
/// Writes data.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('open Rewards, redeem, see the QR', (tester) async {
    final state = await openSignedUp(tester);
    await _givePointsAndReward(state.api.baseUrl, state.customer!.id);
    // the tabs loaded at sign-up; a push would tell the app its points changed
    state.loyaltyChanged();

    await tester.tap(find.text('Rewards').last);
    await settle(tester);
    expect(find.text('500 pts'), findsOneWidget);
    expect(find.text('Retry'), findsNothing);

    await tester.tap(find.text('Rewards Catalogue'));
    await settle(tester);
    await tester.tap(find.text(_reward));
    await settle(tester);
    await tester.tap(find.text('Redeem'));
    await settle(tester);
    expect(find.text('Reward Redeemed!'), findsOneWidget);
    expect(find.text('Show this code to the seller.'), findsOneWidget);
  });
}

const _reward = 'Free Espresso';

/// As the demo administrator: gives the customer 500 points, and adds the reward (400 points) when it is not there yet.
Future<void> _givePointsAndReward(String baseUrl, String customerId) async {
  final admin = ApiClient(baseUrl: baseUrl);
  var step = await admin.post('/auth/login',
      body: {'email': 'admin@lutiano.local', 'password': 'Coffee123!'});
  if (step['mfaRequired'] == true) {
    step = await admin.post('/auth/mfa/verify',
        body: {'challenge': step['challenge'], 'code': '123456'});
  }
  admin.token = step['token'] as String;
  await admin.post('/loyalty/adjustments', body: {
    'customerId': customerId,
    'points': 500,
    'reason': 'GOODWILL',
    'note': 'Integration test'
  });
  bool named(dynamic item, String name) => item['name'] == name;
  final rewards = await admin.get('/loyalty/rewards', query: {'size': '100'});
  if ((rewards['items'] as List).any((r) => named(r, _reward))) return;
  final menu = await admin.get('/public/products', query: {'size': '100'});
  final espresso =
      (menu['items'] as List).firstWhere((p) => named(p, 'Espresso'));
  await admin.post('/loyalty/rewards', body: {
    'name': _reward,
    'rewardType': 'FREE_PRODUCT',
    'pointCost': 400,
    'productId': espresso['id']
  });
}
