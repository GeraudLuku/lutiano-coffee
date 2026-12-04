import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('a release that snaps glides smoothly onto the pin', (tester) async {
    const center = LatLng(4.05, 9.70);
    // a pin 60 px above the focus point at zoom 15 (about 0.0026 degrees of latitude)
    const pinPosition = LatLng(4.05 + 0.0026, 9.70);
    final pins = [MapPin<String>(id: 'a', position: pinPosition, data: 'a')];
    final overlay = ValueNotifier<double>(0);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light(),
      home: Scaffold(
        body: SizedBox(
          width: 400,
          height: 800,
          child: MagneticMap<String>(
            pins: pins,
            selectedId: null,
            center: center,
            coveredFraction: overlay,
            onSelect: (_) {},
            pinBuilder: (context, pin, state) => const SizedBox(width: 10, height: 10),
            snap: const MagneticSnapConfig(startZoom: 15, focusZoom: 15),
          ),
        ),
      ),
    ));
    await tester.pump();

    LatLng camera() => MapCamera.of(tester.element(find.byType(MarkerLayer).first)).center;

    // drag the map down by 40 px, so the pin ends about 20 px from the focus point, inside the snap radius
    final gesture = await tester.startGesture(const Offset(200, 400));
    await gesture.moveBy(const Offset(0, 20));
    await tester.pump(const Duration(milliseconds: 100));
    await gesture.moveBy(const Offset(0, 20));
    // the finger rests before it lifts, so no fling follows the release
    await tester.pump(const Duration(milliseconds: 300));
    await gesture.up();
    // the first frame after the release applies the drag; the snap starts from there
    await tester.pump();

    final snapStart = camera();
    final steps = <double>[];
    var previous = snapStart;
    for (var i = 0; i < 60; i++) {
      await tester.pump(const Duration(milliseconds: 16));
      final now = camera();
      steps.add((now.latitude - previous.latitude).abs());
      previous = now;
    }

    final distance = (pinPosition.latitude - snapStart.latitude).abs();
    final moving = steps.where((s) => s > distance * 0.001).length;
    final firstMove = steps.indexWhere((s) => s > distance * 0.001);
    final largest = steps.reduce((a, b) => a > b ? a : b);
    expect(previous.latitude, closeTo(pinPosition.latitude, distance * 0.05), reason: 'the map ends on the pin');
    expect(firstMove, inInclusiveRange(0, 5), reason: 'the glide starts within about 100 ms of the release');
    expect(moving, greaterThanOrEqualTo(15), reason: 'the glide spreads over many frames, not one jump');
    expect(largest, lessThan(distance * 0.1), reason: 'no single frame carries more than a tenth of the glide');
  });
}
