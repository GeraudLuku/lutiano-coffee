import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_state.dart';
import 'login_screen.dart';

/// Opens sign-in for a guest who asked for something that needs an account. Returns when that route closes.
Future<void> openSignIn(BuildContext context) => Navigator.of(context)
    .push(MaterialPageRoute(builder: (_) => const LoginScreen()));

/// Hearts or un-hearts a product. A guest is sent to sign in first; a failed change is shown and the heart goes back.
void toggleFavouriteOrSignIn(
    BuildContext context, AppState app, String productId) {
  if (!app.signedIn) {
    openSignIn(context);
    return;
  }
  app.toggleFavourite(productId).catchError((e) {
    if (context.mounted) showMessage(context, errorMessage(e), error: true);
  });
}

/// Stands in for a tab that needs an account (orders, rewards, profile) while the customer is a guest.
/// Centred on the screen and kept clear of the status bar.
class SignInPrompt extends StatelessWidget {
  const SignInPrompt({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.person_outline, size: 56, color: AppColors.muted),
            const SizedBox(height: 16),
            Text(l.signInToContinue,
                textAlign: TextAlign.center,
                style:
                    const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Text(l.signInToContinueMessage,
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 24),
            FilledButton(
                onPressed: () => openSignIn(context), child: Text(l.logIn)),
          ]),
        ),
      ),
    );
  }
}
