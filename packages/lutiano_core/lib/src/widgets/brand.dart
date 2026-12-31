import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// The LUTIANO logo, as on the website, with the app's line under it (e.g. "Business OS", "Coffee").
/// On the sign-in background ([onBrand]) it takes one readable colour, as in the website's footer.
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.subtitle, this.onBrand = false});
  final String? subtitle;
  final bool onBrand;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Column(children: [
      Image.asset('assets/logo.png',
          package: 'lutiano_core',
          width: 180,
          color: onBrand ? t.onBrand : (dark ? t.ink : null),
          semanticLabel: 'LUTIANO'),
      if (subtitle != null) ...[
        const SizedBox(height: 6),
        Text(subtitle!,
            style: TextStyle(color: onBrand ? t.onBrandMuted : t.muted)),
      ],
    ]);
  }
}
