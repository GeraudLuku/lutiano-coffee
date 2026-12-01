import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/models.dart';

/// A menu category as a tile: its photo with a dark gradient and the name over it. Used in a lazy horizontal list,
/// so a photo loads only when its tile is about to show.
class CategoryTile extends StatelessWidget {
  const CategoryTile({super.key, required this.category, required this.onTap});
  final MenuCategory category;
  final VoidCallback onTap;

  static const double width = 150, height = 96;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: width,
        height: height,
        child: Material(
          color: AppColors.navy,
          borderRadius: BorderRadius.circular(16),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Stack(fit: StackFit.expand, children: [
              SizedBox.expand(
                  child: ProductImage(url: category.imageUrl, radius: 0)),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0x66000000), Color(0xF2000000)],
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
                    style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 15)),
              ),
            ]),
          ),
        ),
      );
}
