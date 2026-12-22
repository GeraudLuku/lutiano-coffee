import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// How the map settles on a pin when the customer lets go of it. Every value can be changed by the app using the map; the
/// defaults are starting points to tune on real devices.
@immutable
class MagneticSnapConfig {
  const MagneticSnapConfig({
    this.enabled = true,
    this.radius = 100,
    this.hysteresis = 24,
    this.settledPixels = 4,
    this.glideDuration = const Duration(milliseconds: 450),
    this.sampleInterval = const Duration(milliseconds: 120),
    this.settleDelay = const Duration(milliseconds: 60),
    this.startZoom = 14,
    this.focusZoom = 15,
  });

  /// Off: the map never snaps, but a selection still glides to its pin.
  final bool enabled;

  /// How close, in logical pixels to the focus point, a pin must be to be picked when the map is released.
  final double radius;

  /// A new candidate must be this many pixels closer than the current one, so two close pins do not swap back and forth.
  final double hysteresis;

  /// A pin this close to the focus point already counts as centred, so the map does not move again.
  final double settledPixels;

  /// How long the camera takes to glide to a pin.
  final Duration glideDuration;

  /// How often the candidate is worked out while the customer drags.
  final Duration sampleInterval;

  /// The pause after the last drag movement before the snap, so a fling can finish first.
  final Duration settleDelay;

  /// The zoom the map starts at.
  final double startZoom;

  /// The zoom a selection glides to when the map is further out than this.
  final double focusZoom;
}

/// How a pin is drawn: the app decides the look, the map decides the state.
enum MapPinState {
  /// An ordinary pin.
  normal,

  /// The pin the map would pick if it were released now.
  candidate,

  /// The selected pin.
  selected,
}

/// A place on the map: any item with a position. [muted] marks one that is not available right now (drawn grey by the app).
class MapPin<T> {
  const MapPin({
    required this.id,
    required this.position,
    required this.data,
    this.muted = false,
  });

  final String id;
  final LatLng position;
  final T data;
  final bool muted;
}

/// A map where the customer pans freely. When they let go and a pin is close to the focus point (the middle of the part of the map
/// that the [coveredFraction] overlay does not hide), the map glides so that pin sits there and becomes the selection. Nothing moves
/// while the customer drags, and the map's own moves never start a snap, so two pins close together cannot make the map oscillate.
class MagneticMap<T> extends StatefulWidget {
  const MagneticMap({
    super.key,
    required this.pins,
    required this.selectedId,
    required this.center,
    required this.coveredFraction,
    required this.onSelect,
    this.onPinTap,
    required this.pinBuilder,
    this.calloutBuilder,
    this.me,
    this.snap = const MagneticSnapConfig(),
    this.locateTooltip = 'My location',
    this.attribution = '© OpenStreetMap contributors',
    this.userAgent = 'flutter_map',
    this.tiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  });

  final List<MapPin<T>> pins;
  final String? selectedId;

  /// Where the map starts.
  final LatLng center;

  /// The customer's position when it is known; the map then shows a button to return to it.
  final LatLng? me;

  /// The share of the map's height an overlay (the bottom sheet) covers, from 0 to 1.
  final ValueListenable<double> coveredFraction;
  final MagneticSnapConfig snap;

  /// Called when the map picks a pin: by a tap, a release that snapped, or a selection that moved the camera.
  final ValueChanged<MapPin<T>> onSelect;

  /// Called only when the customer taps a pin, not when a drag snaps to a pin.
  final ValueChanged<MapPin<T>>? onPinTap;

  /// Draws a pin in the given state.
  final Widget Function(BuildContext context, MapPin<T> pin, MapPinState state) pinBuilder;

  /// Draws the bubble above the selected pin; without it the selected pin is drawn alone.
  final Widget Function(BuildContext context, MapPin<T> pin)? calloutBuilder;

  final String locateTooltip;

  /// The map's credit, shown on the map as the licence requires.
  final String attribution;

  /// Sent with each tile request; OpenStreetMap refuses apps that do not identify themselves, so pass the app's id.
  final String userAgent;

  /// The tile address; in a dark theme the same tiles are drawn darkened, as OpenStreetMap has no dark style.
  final String tiles;

  @override
  State<MagneticMap<T>> createState() => _MagneticMapState<T>();
}

class _MagneticMapState<T> extends State<MagneticMap<T>> with TickerProviderStateMixin {
  final _map = MapController();

  /// The pin that would be picked if the map were released now.
  final _candidate = ValueNotifier<String?>(null);
  late final AnimationController _glide =
      AnimationController(vsync: this, duration: widget.snap.glideDuration)..addListener(_onGlide);
  StreamSubscription<MapEvent>? _events;
  Timer? _settleTimer, _refocusTimer;
  DateTime _lastSample = DateTime.fromMillisecondsSinceEpoch(0);
  bool _dragging = false;

  /// The selection the map has already moved to; a selection made any other way moves the camera.
  String? _settledId;
  LatLng? _glideFrom, _glideTarget;
  double _glideZoom = 14;
  Size? _size;

  @override
  void initState() {
    super.initState();
    _glideZoom = widget.snap.startZoom;
    _events = _map.mapEventStream.listen(_onMapEvent);
    widget.coveredFraction.addListener(_onOverlayMoved);
  }

  @override
  void didUpdateWidget(MagneticMap<T> old) {
    super.didUpdateWidget(old);
    if (old.coveredFraction != widget.coveredFraction) {
      old.coveredFraction.removeListener(_onOverlayMoved);
      widget.coveredFraction.addListener(_onOverlayMoved);
    }
    // flutter_map reads its initial centre once, so a centre that arrives later (the device position) moves the camera
    if (old.center != widget.center) _map.move(widget.center, widget.snap.startZoom);
    if (widget.selectedId != old.selectedId && widget.selectedId != _settledId) {
      _settledId = widget.selectedId;
      final pin = _find(widget.selectedId);
      if (pin != null) _focusOn(pin);
    }
  }

  @override
  void dispose() {
    _events?.cancel();
    _settleTimer?.cancel();
    _refocusTimer?.cancel();
    widget.coveredFraction.removeListener(_onOverlayMoved);
    _glide.dispose();
    _candidate.dispose();
    _map.dispose();
    super.dispose();
  }

  // ----- gestures and snapping -----

  void _onMapEvent(MapEvent e) {
    // the map's own glides and the app's moves are not the customer's gesture: they never start a snap
    if (e.source == MapEventSource.mapController) return;
    switch (e) {
      case MapEventMoveStart():
        _glide.stop();
        _dragging = true;
        _settleTimer?.cancel();
      case MapEventMove():
        _dragging = true;
        _settleTimer?.cancel();
        if (widget.snap.enabled) _sample(e.camera);
      case MapEventMoveEnd():
        _dragging = false;
        _settleTimer?.cancel();
        if (widget.snap.enabled) {
          _settleTimer = Timer(widget.snap.settleDelay, () => _snap(_map.camera));
        }
      case MapEventFlingAnimationEnd():
        _dragging = false;
        _settleTimer?.cancel();
        if (widget.snap.enabled) _snap(e.camera);
      default:
    }
  }

  /// While dragging: keeps the candidate up to date, throttled, and only moves it when another pin is clearly closer.
  void _sample(MapCamera cam) {
    final now = DateTime.now();
    if (now.difference(_lastSample) < widget.snap.sampleInterval) return;
    _lastSample = now;
    final nearest = _nearest(cam);
    if (nearest == null) {
      _candidate.value = null;
      return;
    }
    final current = _find(_candidate.value);
    if (current != null && current.id != nearest.id) {
      final currentDistance = _distance(cam, current);
      if (currentDistance <= widget.snap.radius &&
          _distance(cam, nearest) > currentDistance - widget.snap.hysteresis) {
        return;
      }
    }
    _candidate.value = nearest.id;
  }

  /// On release: picks the nearest pin in range and glides to it. Out of range, the map stays where the customer left it.
  void _snap(MapCamera cam) {
    _candidate.value = null;
    final best = _nearest(cam);
    if (best == null) return;
    _settledId = best.id;
    if (best.id != widget.selectedId) widget.onSelect(best);
    if (_distance(cam, best) > widget.snap.settledPixels) {
      _centreOn(best.position, cam, zoom: cam.zoom);
    }
  }

  /// The visible pin closest to the focus point within the snapping radius, or null. Ties go to the lower id, so dense pins pick
  /// the same one every time.
  MapPin<T>? _nearest(MapCamera cam) {
    MapPin<T>? best;
    var bestDistance = widget.snap.radius;
    for (final pin in widget.pins) {
      if (!cam.visibleBounds.contains(pin.position)) continue;
      final d = _distance(cam, pin);
      if (d < bestDistance || (best != null && d == bestDistance && pin.id.compareTo(best.id) < 0)) {
        best = pin;
        bestDistance = d;
      }
    }
    return best;
  }

  // ----- focus and camera -----

  /// The middle of the map area the overlay does not cover.
  Offset _focusPoint(MapCamera cam) =>
      Offset(cam.size.width / 2, cam.size.height * (1 - widget.coveredFraction.value) / 2);

  double _distance(MapCamera cam, MapPin<T> pin) =>
      (cam.latLngToScreenOffset(pin.position) - _focusPoint(cam)).distance;

  /// Glides so that [at] sits at the focus point.
  void _centreOn(LatLng at, MapCamera cam, {required double zoom}) {
    final shift = cam.latLngToScreenOffset(at) - _focusPoint(cam);
    final centre = cam.screenOffsetToLatLng(Offset(cam.size.width / 2, cam.size.height / 2) + shift);
    _glideTo(centre, zoom, cam);
  }

  /// A selection made from outside the map or by a tap: glides there, zooming in when the map is further out than the focus zoom.
  void _focusOn(MapPin<T> pin) {
    final cam = _map.camera;
    _centreOn(pin.position, cam, zoom: math.max(cam.zoom, widget.snap.focusZoom));
  }

  void _glideTo(LatLng to, double zoom, MapCamera cam) {
    _glide.stop();
    _glideFrom = cam.center;
    _glideTarget = to;
    _glideZoom = zoom;
    _glide.forward(from: 0);
  }

  void _onGlide() {
    final from = _glideFrom, to = _glideTarget;
    if (from == null || to == null) return;
    // ease in and out, so the map is visibly moving from the first frame to the last instead of flicking and crawling
    final t = Curves.easeInOutCubic.transform(_glide.value);
    _map.move(
        LatLng(from.latitude + (to.latitude - from.latitude) * t, from.longitude + (to.longitude - from.longitude) * t),
        _glideZoom);
  }

  /// The overlay moved or the map's size changed: keeps the selection at the focus point once it settles.
  void _onOverlayMoved() {
    _refocusTimer?.cancel();
    _refocusTimer = Timer(widget.snap.settleDelay, () {
      if (_dragging) return;
      final pin = _find(widget.selectedId);
      if (pin != null) _focusOn(pin);
    });
  }

  /// A tap on a pin: selects it, glides the camera there and tells the app it was tapped.
  void _select(MapPin<T> pin) {
    _settledId = pin.id;
    widget.onSelect(pin);
    _focusOn(pin);
    widget.onPinTap?.call(pin);
  }

  MapPin<T>? _find(String? id) {
    if (id == null) return null;
    for (final pin in widget.pins) {
      if (pin.id == id) return pin;
    }
    return null;
  }

  // ----- build -----

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return LayoutBuilder(builder: (context, box) {
      final size = Size(box.maxWidth, box.maxHeight);
      if (_size != null && _size != size) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _onOverlayMoved();
        });
      }
      _size = size;
      return Stack(children: [
        FlutterMap(
          mapController: _map,
          // shown wherever tiles have not loaded yet, so the empty map still follows light and dark mode
          options: MapOptions(
            initialCenter: widget.center,
            initialZoom: widget.snap.startZoom,
            backgroundColor: dark ? const Color(0xFF1B2538) : const Color(0xFFEFEBE0),
          ),
          children: [
            TileLayer(
              urlTemplate: widget.tiles,
              userAgentPackageName: widget.userAgent,
              tileBuilder: dark ? darkModeTileBuilder : null,
            ),
            ValueListenableBuilder<String?>(
              valueListenable: _candidate,
              builder: (context, candidateId, _) => MarkerLayer(markers: _markers(context, candidateId)),
            ),
          ],
        ),
        Positioned(left: 8, top: 8, child: _Attribution(text: widget.attribution)),
        if (widget.me != null)
          // sits just above the sheet's top edge, so it moves as the sheet is dragged; the empty rest of the layer lets touches through
          Positioned.fill(
            child: ValueListenableBuilder<double>(
              valueListenable: widget.coveredFraction,
              builder: (context, covered, _) => Align(
                alignment: Alignment.bottomRight,
                child: Padding(
                  padding: EdgeInsets.only(right: 16, bottom: size.height * covered + 16),
                  child: Material(
                    color: context.tokens.surface,
                    shape: const CircleBorder(),
                    elevation: 3,
                    child: IconButton(
                      tooltip: widget.locateTooltip,
                      icon: Icon(Icons.navigation_outlined, color: context.tokens.brand),
                      onPressed: () => _glideTo(widget.me!, widget.snap.focusZoom, _map.camera),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ]);
    });
  }

  List<Marker> _markers(BuildContext context, String? candidateId) {
    final selected = _find(widget.selectedId);
    return [
      for (final pin in widget.pins)
        if (pin.id != widget.selectedId)
          Marker(
            point: pin.position,
            width: 44,
            height: 44,
            child: GestureDetector(
              onTap: () => _select(pin),
              behavior: HitTestBehavior.opaque,
              child: widget.pinBuilder(
                  context, pin, pin.id == candidateId ? MapPinState.candidate : MapPinState.normal),
            ),
          ),
      // the selection last, so it is drawn above the others, with its callout above it
      if (selected != null)
        Marker(
          point: selected.position,
          width: 230,
          height: 130,
          alignment: Alignment.bottomCenter,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (widget.calloutBuilder != null) widget.calloutBuilder!(context, selected),
            if (widget.calloutBuilder != null) const SizedBox(height: 4),
            GestureDetector(
              onTap: () => _select(selected),
              behavior: HitTestBehavior.opaque,
              child: widget.pinBuilder(context, selected, MapPinState.selected),
            ),
          ]),
        ),
    ];
  }
}

class _Attribution extends StatelessWidget {
  const _Attribution({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
            color: context.tokens.surface.withValues(alpha: 0.8),
            borderRadius: BorderRadius.circular(4)),
        child: Text(text, style: const TextStyle(fontSize: 10)),
      );
}
