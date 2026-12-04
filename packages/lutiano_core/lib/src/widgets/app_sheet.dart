import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import 'feedback.dart';

/// The bottom sheet every form and confirmation in the apps uses: a drag handle, rounded top corners, and the content
/// given by [builder]. Keyboard space is respected, so the primary button stays visible while typing.
Future<T?> showAppSheet<T>(BuildContext context,
        {required WidgetBuilder builder}) =>
    showModalBottomSheet<T>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      backgroundColor: context.tokens.surface,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      builder: builder,
    );

/// The layout of a sheet: icon tile, centred title and body, optional fields, an error, and the two buttons.
/// [destructive] turns the icon tile and the primary button red.
class AppSheet extends StatelessWidget {
  const AppSheet({
    super.key,
    required this.title,
    this.icon,
    this.body,
    this.child,
    this.error,
    this.primaryLabel,
    this.onPrimary,
    this.secondaryLabel,
    this.onSecondary,
    this.destructive = false,
    this.busy = false,
  });

  final String title;
  final IconData? icon;
  final String? body;

  /// Fields or a list, placed between the body and the error.
  final Widget? child;
  final String? error;
  final String? primaryLabel;
  final VoidCallback? onPrimary;
  final String? secondaryLabel;

  /// Defaults to closing the sheet without a result.
  final VoidCallback? onSecondary;
  final bool destructive;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
          24, 4, 24, 24 + MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _SheetHeader(
                  title: title,
                  body: body,
                  icon: icon,
                  destructive: destructive),
              if (child != null) ...[const SizedBox(height: 20), child!],
              if (error != null) ...[
                const SizedBox(height: 16),
                ErrorBanner(error!),
              ],
              if (primaryLabel != null) ...[
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: busy ? null : onPrimary,
                  style: destructive
                      ? FilledButton.styleFrom(
                          backgroundColor: context.tokens.danger,
                          foregroundColor: context.tokens.surface)
                      : null,
                  child: busy
                      ? SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: context.tokens.surface))
                      : Text(primaryLabel!),
                ),
              ],
              if (secondaryLabel != null) ...[
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: busy
                      ? null
                      : onSecondary ?? () => Navigator.of(context).pop(),
                  child: Text(secondaryLabel!),
                ),
              ],
            ]),
      ),
    );
  }
}

/// A yes/no sheet. Resolves to true when confirmed, false otherwise (including dismissing the sheet).
Future<bool> showConfirmSheet(
  BuildContext context, {
  required IconData icon,
  required String title,
  String? body,
  required String confirmLabel,
  required String cancelLabel,
  bool destructive = false,
}) async {
  final ok = await showAppSheet<bool>(context,
      builder: (ctx) => AppSheet(
            title: title,
            icon: icon,
            body: body,
            destructive: destructive,
            primaryLabel: confirmLabel,
            onPrimary: () => Navigator.of(ctx).pop(true),
            secondaryLabel: cancelLabel,
            onSecondary: () => Navigator.of(ctx).pop(false),
          ));
  return ok ?? false;
}

/// One row of a [showChoiceSheet]. [selected] shows a filled radio.
class ChoiceOption<T> {
  const ChoiceOption({
    required this.value,
    required this.title,
    this.subtitle,
    this.selected = false,
  });

  final T value;
  final String title;
  final String? subtitle;
  final bool selected;
}

/// The icon tile, title and body at the top of a list sheet.
class _SheetHeader extends StatelessWidget {
  const _SheetHeader(
      {required this.title, this.body, this.icon, this.destructive = false});
  final String title;
  final String? body;
  final IconData? icon;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final tint = destructive ? context.tokens.danger : context.tokens.brand;
    final tile =
        destructive ? context.tokens.dangerSoft : context.tokens.accentSoft;
    return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (icon != null)
            Center(
              child: Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                    color: tile, borderRadius: BorderRadius.circular(18)),
                child: Icon(icon, color: tint, size: 30),
              ),
            ),
          if (icon != null) const SizedBox(height: 16),
          Text(title,
              textAlign: TextAlign.center,
              style: TextStyle(
                  color: context.tokens.brand,
                  fontSize: 22,
                  fontWeight: FontWeight.w800)),
          if (body != null && body!.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(body!,
                textAlign: TextAlign.center,
                style: TextStyle(color: context.tokens.muted, height: 1.4)),
          ],
        ],
      );
  }
}

/// One row of an action sheet.
class ActionOption<T> {
  const ActionOption(
      {required this.value, required this.title, required this.icon});
  final T value;
  final String title;
  final IconData icon;
}

/// A list of actions in a sheet. Returns the chosen value, or null when dismissed.
Future<T?> showActionSheet<T>(
  BuildContext context, {
  required String title,
  String? body,
  IconData? icon,
  required List<ActionOption<T>> options,
}) =>
    showAppSheet<T>(context,
        builder: (ctx) => Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _SheetHeader(title: title, body: body, icon: icon),
                const SizedBox(height: 12),
                for (final o in options)
                  ListTile(
                    contentPadding: EdgeInsets.symmetric(horizontal: 8),
                    leading: Icon(o.icon, color: context.tokens.brand),
                    title: Text(o.title,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    onTap: () => Navigator.of(ctx).pop(o.value),
                  ),
              ],
            ));

/// A list of choices in a sheet. Returns the chosen value, or null when the sheet is dismissed.
Future<T?> showChoiceSheet<T>(
  BuildContext context, {
  required String title,
  String? body,
  IconData? icon,
  required List<ChoiceOption<T>> options,
}) =>
    showAppSheet<T>(context,
        builder: (ctx) => Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _SheetHeader(title: title, body: body, icon: icon),
                const SizedBox(height: 12),
                for (final o in options)
                  ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                    leading: Icon(
                        o.selected
                            ? Icons.radio_button_checked
                            : Icons.radio_button_unchecked,
                        color: context.tokens.brand),
                    title: Text(o.title,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: o.subtitle == null ? null : Text(o.subtitle!),
                    onTap: () => Navigator.of(ctx).pop(o.value),
                  ),
              ],
            ));
