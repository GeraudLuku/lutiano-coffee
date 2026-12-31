import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import 'skeleton.dart';

/// Turns the media paths the API returns into full addresses; an app puts one above its screens (see [MediaUrls.resolve]).
class MediaUrls extends InheritedWidget {
  const MediaUrls({super.key, required this.toUrl, required super.child});
  final String? Function(String? url) toUrl;

  static String? resolve(BuildContext context, String? url) =>
      context.getInheritedWidgetOfExactType<MediaUrls>()?.toUrl(url);

  @override
  bool updateShouldNotify(MediaUrls old) => toUrl != old.toUrl;
}

/// Product photo served by the API, or [_NoPhoto] without one. It fills its space unless it has a [size].
class ProductImage extends StatelessWidget {
  const ProductImage(
      {super.key, required this.url, this.size, this.radius = 10});
  final String? url;
  final double? size;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final resolved = MediaUrls.resolve(context, url);
    // the pattern needs room: a thumbnail shows the cup alone
    final placeholder = _NoPhoto(pattern: size == null || size! >= 100);
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: SizedBox(
        width: size,
        height: size,
        child: resolved == null
            ? placeholder
            : Image.network(resolved,
                fit: BoxFit.cover,
                // a plain grey block until the photo arrives
                loadingBuilder: (context, child, progress) => progress == null
                    ? child
                    : const SkeletonBox(height: null, radius: 0),
                errorBuilder: (_, __, ___) => placeholder),
      ),
    );
  }
}

/// The website's stand-in for a photo: a cup, over the coffee pattern when there is room.
class _NoPhoto extends StatelessWidget {
  const _NoPhoto({required this.pattern});
  final bool pattern;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return ColoredBox(
      color: t.surfaceMuted,
      child: Stack(fit: StackFit.expand, children: [
        if (pattern)
          Image.asset('assets/doodle.png',
              package: 'lutiano_core',
              repeat: ImageRepeat.repeat,
              color: t.ink.withValues(alpha: 0.18),
              excludeFromSemantics: true),
        FractionallySizedBox(
            widthFactor: 0.4,
            heightFactor: 0.4,
            child: Image.asset('assets/cup.png',
                package: 'lutiano_core',
                color: t.ink,
                excludeFromSemantics: true)),
      ]),
    );
  }
}
