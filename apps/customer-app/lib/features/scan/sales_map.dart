import 'package:flutter/foundation.dart';
import 'package:latlong2/latlong.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../core/location.dart';
import '../../data/models.dart';
import 'sales_point_status.dart';

/// The sales points on a magnetic map (the mechanics live in lutiano_core): a cup pin for each point with a position, and a callout
/// above the selected one. Pins and callout use the theme tokens, so they follow light and dark mode.
class SalesPointMap extends StatelessWidget {
  const SalesPointMap({
    super.key,
    required this.points,
    required this.selectedId,
    required this.center,
    required this.coveredFraction,
    required this.onSelect,
    required this.onOpen,
    this.onPinTap,
    this.me,
    this.snap = const MagneticSnapConfig(),
  });

  final List<SalesPoint> points;
  final String? selectedId;
  final LatLng center;
  final LatLng? me;

  /// The share of the map's height the bottom sheet covers.
  final ValueListenable<double> coveredFraction;

  /// How the map snaps to points. The app passes its own values here to tune them.
  final MagneticSnapConfig snap;
  final ValueChanged<SalesPoint> onSelect;
  final ValueChanged<SalesPoint> onOpen;

  /// Called when a pin is tapped (not when a drag snaps to a pin).
  final ValueChanged<SalesPoint>? onPinTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final pins = [
      for (final p in points)
        if (p.latitude != null && p.longitude != null)
          MapPin<SalesPoint>(
            id: p.id,
            position: LatLng(p.latitude!, p.longitude!),
            data: p,
            muted: !p.openNow,
          ),
    ];
    return MagneticMap<SalesPoint>(
      pins: pins,
      selectedId: selectedId,
      center: center,
      me: me,
      coveredFraction: coveredFraction,
      snap: snap,
      locateTooltip: l.myLocation,
      userAgent: 'com.lutiano.lutiano_customer',
      onSelect: (pin) => onSelect(pin.data),
      onPinTap: (pin) => onPinTap?.call(pin.data),
      pinBuilder: (context, pin, state) => _Pin(pin: pin, state: state),
      calloutBuilder: (context, pin) =>
          _Callout(point: pin.data, onTap: () => onOpen(pin.data)),
    );
  }
}

/// A cup pin. The candidate grows a little and gets a white outline; the selection is larger and dark; a closed point is grey.
class _Pin extends StatelessWidget {
  const _Pin({required this.pin, required this.state});
  final MapPin<SalesPoint> pin;
  final MapPinState state;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final selected = state == MapPinState.selected;
    // semantic pairs, so every state reads in light and dark: the selected pin is ink with a surface cup
    final background = selected
        ? t.ink
        : pin.muted
            ? t.muted
            : t.accent;
    final icon = selected
        ? t.surface
        : pin.muted
            ? t.surface
            : t.onAccent;
    return AnimatedScale(
      scale: state == MapPinState.candidate ? 1.25 : 1,
      duration: const Duration(milliseconds: 180),
      child: Container(
        width: selected ? 46 : 36,
        height: selected ? 46 : 36,
        decoration: BoxDecoration(
          color: background,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2.5),
          boxShadow: [
            // the selection glows in the accent colour, as in the design
            if (selected)
              BoxShadow(
                  color: t.accent.withValues(alpha: 0.45),
                  blurRadius: 18,
                  spreadRadius: 6),
            const BoxShadow(
                color: Color(0x33000000), blurRadius: 6, offset: Offset(0, 2)),
          ],
        ),
        child: Icon(Icons.local_cafe, size: selected ? 22 : 18, color: icon),
      ),
    );
  }
}

/// The name, distance and status above the selected pin; a tap opens the sales point.
class _Callout extends StatelessWidget {
  const _Callout({required this.point, required this.onTap});
  final SalesPoint point;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final locale = Localizations.localeOf(context).toString();
    final distance = point.distanceM == null
        ? null
        : DeviceLocation.distanceText(point.distanceM!, locale);
    final t = context.tokens;
    final status = salesPointStatus(context, point);
    return Material(
      color: context.tokens.surface,
      elevation: 4,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
          child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(point.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w800)),
                Text.rich(
                  TextSpan(children: [
                    if (distance != null)
                      TextSpan(
                          text: '$distance · ',
                          style: TextStyle(color: t.muted)),
                    TextSpan(
                        text: status,
                        style: TextStyle(
                            color: point.openNow ? t.success : t.danger,
                            fontWeight: FontWeight.w700)),
                  ]),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12),
                ),
              ]),
        ),
      ),
    );
  }
}
