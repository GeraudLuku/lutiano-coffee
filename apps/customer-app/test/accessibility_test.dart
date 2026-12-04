import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/features/home/home_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fakes.dart';
import 'support/harness.dart';

FakeApi _menuApi() => FakeApi({
      'GET /public/categories': (_) => (
            200,
            FakeApi.page([
              {'id': 'c1', 'name': 'Coffee', 'image_url': null}
            ])
          ),
      'GET /public/products': (_) => (200, FakeApi.page([cappuccino])),
    });

void main() {
  testWidgets('home meets the tap-target and label guidelines', (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(testApp(
        home: const HomeScreen(), state: AppState(api: _menuApi().client())));
    await tester.pumpAndSettle();
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    handle.dispose();
  });

  testWidgets('a category is one named button', (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(testApp(
        home: const HomeScreen(), state: AppState(api: _menuApi().client())));
    await tester.pumpAndSettle();
    expect(
        tester.getSemantics(find.bySemanticsLabel('Coffee').first),
        matchesSemantics(label: 'Coffee', isButton: true, hasTapAction: true));
    handle.dispose();
  });

  testWidgets('home has no overflow at twice the text size', (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(testApp(
        home: const HomeScreen(),
        state: AppState(api: _menuApi().client()),
        textScale: 2));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
