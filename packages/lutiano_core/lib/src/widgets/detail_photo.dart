import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import 'product_image.dart';

/// The large photo at the top of a detail page. Without one it shows a soft accent panel with a centred cup, rather than an empty box.
class DetailPhoto extends StatelessWidget {
  const DetailPhoto({super.key, required this.url, this.radius = 0});
  final String? url;
  final double radius;

  @override
  Widget build(BuildContext context) {
    if (url != null) return ProductImage(url: url, radius: radius);
    final t = context.tokens;
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: ColoredBox(
        color: t.accentSoft,
        child: Center(
            child: Icon(Icons.local_cafe,
                size: 84, color: t.brand.withValues(alpha: 0.85))),
      ),
    );
  }
}
