import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

/// The pinned strip above a product's add-on groups: one chip per group. It appears once the page has scrolled past
/// the first group; the chip for the group in view is highlighted, and tapping one jumps to that group.
class AddonGroupStrip extends StatelessWidget {
  const AddonGroupStrip({
    super.key,
    required this.names,
    required this.active,
    required this.onTap,
  });

  final List<String> names;
  final int active;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Theme.of(context).scaffoldBackgroundColor,
      elevation: 2,
      child: SizedBox(
        height: 52,
        child: FilterChips<int>(
          options: [for (var i = 0; i < names.length; i++) (i, names[i])],
          selected: active,
          showAll: false,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          onSelected: (i) => onTap(i!),
        ),
      ),
    );
  }
}
