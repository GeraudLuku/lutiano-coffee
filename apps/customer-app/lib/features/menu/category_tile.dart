import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/models.dart';

/// A menu category as a tile: its photo with a dark gradient and the name over it. Used in a lazy horizontal list,
/// so a photo loads only when its tile is about to show.
class CategoryTile extends StatelessWidget {
  const CategoryTile({super.key, required this.category, required this.onTap});
  final MenuCategory category;
  final VoidCallback onTap;

  static const double width = 150;

  /// 96 pixels, growing with the text size (up to 160) so a large font still fits.
  static double heightOf(BuildContext context) =>
      MediaQuery.textScalerOf(context).scale(96).clamp(96.0, 160.0);

  @override
  Widget build(BuildContext context) => Semantics(
      button: true,
      label: category.name,
      onTap: onTap,
      child: ExcludeSemantics(
          child: SizedBox(
        width: width,
        height: heightOf(context),
        child: Material(
          color: context.tokens.brand,
          borderRadius: BorderRadius.circular(16),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Stack(fit: StackFit.expand, children: [
              SizedBox.expand(
                  child: ProductImage(url: category.imageUrl, radius: 0)),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      context.tokens.imageScrimTop,
                      context.tokens.imageScrimBottom
                    ],
                  ),
                ),
              ),
              Positioned(
                left: 12,
                right: 12,
                bottom: 10,
                child: Text(category.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        color: context.tokens.onImage,
                        fontWeight: FontWeight.w800,
                        fontSize: 15)),
              ),
            ]),
          ),
        ),
      )));
}
