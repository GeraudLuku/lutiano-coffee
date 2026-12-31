import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../l10n/core_l10n.dart';
import '../update/update_policy.dart';
import 'brand.dart';

/// The update screen. [UpdateDecision.soft] is cancellable ([onLater]); [UpdateDecision.forced] has one action and no way
/// past it; [UpdateDecision.maintenance] has a "check again" action and no store link.
class UpdatePage extends StatelessWidget {
  const UpdatePage({
    super.key,
    required this.mode,
    required this.appName,
    required this.storeUrl,
    this.onLater,
    this.onCheckAgain,
  });

  final UpdateDecision mode;
  final String appName;
  final String storeUrl;
  final VoidCallback? onLater;
  final VoidCallback? onCheckAgain;

  Future<void> _openStore() async {
    try {
      await launchUrl(Uri.parse(storeUrl),
          mode: LaunchMode.externalApplication);
    } catch (_) {
      /* the device could not open the store; the user can try again */
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.coreL10n;
    final t = context.tokens;
    final (title, body, action) = switch (mode) {
      UpdateDecision.soft => (
          l.updateSoftTitle,
          l.updateSoftBody(appName),
          l.updateNow
        ),
      UpdateDecision.maintenance => (
          l.updateMaintenanceTitle,
          l.updateMaintenanceBody(appName),
          l.updateCheckAgain
        ),
      _ => (l.updateForcedTitle, l.updateForcedBody(appName), l.updateNow),
    };
    final isMaintenance = mode == UpdateDecision.maintenance;

    return Material(
      color: t.background,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(
            children: [
              const Spacer(),
              const BrandLogo(),
              const SizedBox(height: 32),
              Text(
                title,
                textAlign: TextAlign.center,
                style: HeadingStyle(color: t.ink, fontSize: 26),
              ),
              const SizedBox(height: 12),
              Text(
                body,
                textAlign: TextAlign.center,
                style: TextStyle(color: t.muted, fontSize: 16, height: 1.4),
              ),
              const Spacer(),
              FilledButton(
                onPressed: isMaintenance ? onCheckAgain : _openStore,
                child: Text(action),
              ),
              if (onLater != null)
                TextButton(
                  onPressed: onLater,
                  child: Text(l.updateLater, style: TextStyle(color: t.ink)),
                ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}
