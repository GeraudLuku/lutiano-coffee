import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  Future<List<String>> shown(WidgetTester tester, double? size) async {
    await tester.pumpWidget(MaterialApp(
        theme: AppTheme.light(),
        home: Center(
            child: SizedBox(
                width: 300,
                height: 300,
                child: Center(child: ProductImage(url: null, size: size))))));
    return tester
        .widgetList<Image>(find.byType(Image))
        .map((i) => (i.image as AssetImage).assetName)
        .toList();
  }

  testWidgets('without a photo, a large picture shows the cup on the pattern',
      (tester) async {
    expect(await shown(tester, null), ['assets/doodle.png', 'assets/cup.png']);
  });

  testWidgets('without a photo, a thumbnail shows the cup alone',
      (tester) async {
    expect(await shown(tester, 56), ['assets/cup.png']);
  });
}
