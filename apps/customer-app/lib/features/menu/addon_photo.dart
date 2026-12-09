import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

/// An add-on's photo, or a generic icon when it has none.
class AddonPhoto extends StatelessWidget {
  const AddonPhoto({super.key, required this.url, required this.size});
  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) {
    if (url != null) {
      return ProductImage(url: url, size: size, radius: 10);
    }
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: context.tokens.accentSoft,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Icon(Icons.local_cafe_outlined,
          color: context.tokens.muted, size: size * 0.45),
    );
  }
}
