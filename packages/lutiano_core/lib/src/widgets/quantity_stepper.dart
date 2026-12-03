import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import '../l10n/core_l10n.dart';

class QuantityStepper extends StatelessWidget {
  const QuantityStepper(
      {super.key, required this.value, this.onMinus, this.onPlus, this.onEdit});
  final int value;
  final VoidCallback? onMinus, onPlus;

  /// When given, tapping the number calls it (to type a quantity instead of tapping + many times).
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) =>
      Row(mainAxisSize: MainAxisSize.min, children: [
        _btn(context, Icons.remove, onMinus, context.coreL10n.decreaseQuantity),
        Semantics(
          liveRegion: true,
          label: context.coreL10n.quantityValue('$value'),
          child: InkWell(
            onTap: onEdit,
            child: SizedBox(
                width: onEdit == null ? 30 : 44,
                height: 48,
                child: Center(
                    child: Text('$value',
                        style: const TextStyle(fontWeight: FontWeight.w800)))),
          ),
        ),
        _btn(context, Icons.add, onPlus, context.coreL10n.increaseQuantity),
      ]);

  /// A 48-pixel tap target around the 40-pixel round button it looks like.
  Widget _btn(BuildContext context, IconData icon, VoidCallback? onTap,
          String label) =>
      Semantics(
        button: true,
        enabled: onTap != null,
        label: label,
        child: ExcludeSemantics(
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: SizedBox(
              width: 48,
              height: 48,
              child: Center(
                child: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: context.tokens.line)),
                  child: Icon(icon,
                      size: 20,
                      color: onTap == null
                          ? context.tokens.muted
                          : context.tokens.ink),
                ),
              ),
            ),
          ),
        ),
      );
}

class AddButton extends StatelessWidget {
  const AddButton({super.key, this.onPressed});
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 48,
        height: 48,
        child: IconButton.filled(
          tooltip: context.coreL10n.addToCart,
          padding: EdgeInsets.zero,
          onPressed: onPressed,
          icon: Icon(Icons.add, size: 20),
          style: IconButton.styleFrom(
              backgroundColor: context.tokens.accent,
              foregroundColor: context.tokens.brand,
              disabledBackgroundColor: context.tokens.line),
        ),
      );
}
