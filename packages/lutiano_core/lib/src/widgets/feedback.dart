import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import '../l10n/core_l10n.dart';

class EmptyState extends StatelessWidget {
  const EmptyState(
      {super.key,
      required this.icon,
      required this.title,
      this.message,
      this.action});
  final IconData icon;
  final String title;
  final String? message;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 16),
        child: Column(children: [
          Icon(icon, size: 44, color: context.tokens.muted),
          const SizedBox(height: 10),
          Text(title,
              textAlign: TextAlign.center,
              style:
                  const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          if (message != null) ...[
            const SizedBox(height: 4),
            Text(message!,
                textAlign: TextAlign.center,
                style: TextStyle(color: context.tokens.muted))
          ],
          if (action != null) ...[const SizedBox(height: 14), action!],
        ]),
      );
}

class ErrorBanner extends StatelessWidget {
  const ErrorBanner(this.message, {super.key, this.onRetry});
  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
        decoration: BoxDecoration(
            color: context.tokens.dangerSoft,
            borderRadius: BorderRadius.circular(12)),
        child: Row(children: [
          Icon(Icons.error_outline, color: context.tokens.danger),
          const SizedBox(width: 10),
          Expanded(
              child:
                  Text(message, style: TextStyle(color: context.tokens.danger))),
          if (onRetry != null)
            TextButton(onPressed: onRetry, child: Text(context.coreL10n.retry)),
        ]),
      );
}

class InfoNote extends StatelessWidget {
  const InfoNote(this.message,
      {super.key,
      this.icon = Icons.info_outline,
      this.tone = StatusTone.info});
  final String message;
  final IconData icon;
  final StatusTone tone;

  @override
  Widget build(BuildContext context) {
    final colors = context.tokens.tone(tone);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
          color: colors.background, borderRadius: BorderRadius.circular(12)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, color: colors.foreground, size: 20),
        const SizedBox(width: 10),
        Expanded(
            child: Text(message,
                style: TextStyle(color: colors.foreground, height: 1.35))),
      ]),
    );
  }
}

/// A short message at the bottom, on one line: a long message is cut with an ellipsis, never wrapped.
/// An optional [actionLabel] adds one button (for example "View cart") on the same line.
void showMessage(BuildContext context, String message,
    {bool error = false, String? actionLabel, VoidCallback? onAction}) {
  final t = context.tokens;
  final text = Text(message, maxLines: 1, overflow: TextOverflow.ellipsis);
  final hasAction = actionLabel != null && onAction != null;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
        // the button sits in the content row, not in SnackBar.action, so the text and the button share one line
        content: hasAction
            ? Row(children: [
                Expanded(child: text),
                TextButton(
                    style: TextButton.styleFrom(
                        foregroundColor: t.onToast,
                        padding: const EdgeInsets.symmetric(horizontal: 8)),
                    onPressed: onAction,
                    child: Text(actionLabel,
                        maxLines: 1, overflow: TextOverflow.ellipsis)),
              ])
            : text,
        backgroundColor: error ? t.danger : t.toast));
}
