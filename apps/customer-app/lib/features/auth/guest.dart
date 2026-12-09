import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_state.dart';
import 'login_screen.dart';
import 'signup_screen.dart';

/// Opens sign-in for a guest who asked for something that needs an account. Returns when that route closes.
Future<void> openSignIn(BuildContext context) => Navigator.of(context)
    .push(MaterialPageRoute(builder: (_) => const LoginScreen()));

/// Hearts or un-hearts a product, for guests too (kept on the phone until sign-in). A failed change is shown and the heart goes back.
void toggleHeart(BuildContext context, AppState app, String productId) {
  app.toggleFavourite(productId).catchError((e) {
    if (context.mounted) showMessage(context, errorMessage(e), error: true);
  });
}

/// Stands in for a tab that needs an account (orders, rewards, profile) while the customer is a guest: it says what signing in
/// unlocks there, with the way in for both returning and new customers. Centred on the screen and kept clear of the status bar.
class SignInPrompt extends StatelessWidget {
  const SignInPrompt(
      {super.key, this.icon = Icons.person_outline, this.title, this.message});

  final IconData icon;

  /// Default to the general "sign in to continue" wording.
  final String? title, message;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 88,
              height: 88,
              decoration: BoxDecoration(
                  color: context.tokens.accentSoft, shape: BoxShape.circle),
              child: Icon(icon, size: 44, color: context.tokens.ink),
            ),
            const SizedBox(height: 18),
            Text(title ?? l.signInToContinue,
                textAlign: TextAlign.center,
                style:
                    const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Text(message ?? l.signInToContinueMessage,
                textAlign: TextAlign.center,
                style: TextStyle(color: context.tokens.muted, height: 1.4)),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                  onPressed: () => openSignIn(context), child: Text(l.logIn)),
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                  onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const SignUpScreen())),
                  child: Text(l.createAccount)),
            ),
          ]),
        ),
      ),
    );
  }
}
