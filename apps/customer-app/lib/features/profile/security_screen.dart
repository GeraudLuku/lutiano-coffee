import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_scope.dart';

/// Password, the second step, other devices and deleting the account.
class SecurityScreen extends StatelessWidget {
  const SecurityScreen({super.key});

  Future<void> _run(
      BuildContext context, Future<void> Function() action, String done) async {
    try {
      await action();
      if (context.mounted) showMessage(context, done);
    } catch (e) {
      if (context.mounted) showMessage(context, errorMessage(e), error: true);
    }
  }

  Future<void> _changePassword(BuildContext context) async {
    final app = AppScope.read(context);
    final l = context.l10n;
    final me = app.customer!;
    String? currentText;
    String? nextText;
    String? problem;
    await showAppSheet<void>(context,
        builder: (sheetCtx) => DialogFields(
              count: 2,
              builder: (_, f) => StatefulBuilder(
                builder: (ctx, setLocal) {
                  return AppSheet(
                    title: me.hasPassword ? l.changePassword : l.setPassword,
                    icon: Icons.key_outlined,
                    error: problem,
                    primaryLabel: l.save,
                    onPrimary: () {
                      if (me.hasPassword && f[0].text.isEmpty) {
                        setLocal(() => problem = l.enterYourPassword);
                        return;
                      }
                      if (f[1].text.length < 10) {
                        setLocal(() => problem = l.passwordTooShort);
                        return;
                      }
                      currentText = f[0].text;
                      nextText = f[1].text;
                      Navigator.of(sheetCtx).pop();
                    },
                    secondaryLabel: l.cancel,
                    child: Column(children: [
                      if (me.hasPassword) ...[
                        TextField(
                            controller: f[0],
                            obscureText: true,
                            decoration:
                                InputDecoration(hintText: l.currentPassword)),
                        const SizedBox(height: 12),
                      ],
                      TextField(
                          controller: f[1],
                          obscureText: true,
                          decoration:
                              InputDecoration(hintText: l.newPasswordMin)),
                    ]),
                  );
                },
              ),
            ));
    if (nextText != null && context.mounted) {
      await _run(context, () async {
        await app.account
            .changePassword(me.hasPassword ? currentText : null, nextText!);
        await app.reloadProfile();
      }, l.passwordChanged);
    }
  }

  Future<void> _delete(BuildContext context) async {
    final app = AppScope.read(context);
    final l = context.l10n;
    final me = app.customer!;
    if (!me.hasPassword) {
      try {
        await app.account.sendDeletionCode();
      } catch (e) {
        if (context.mounted) showMessage(context, errorMessage(e), error: true);
        return;
      }
    }
    if (!context.mounted) return;
    String? value;
    String? problem;
    await showAppSheet<void>(context,
        builder: (sheetCtx) => DialogFields(
              builder: (_, f) => StatefulBuilder(
                builder: (ctx, setLocal) {
                  return AppSheet(
                    title: l.deleteAccountQuestion,
                    icon: Icons.delete_outline,
                    body: l.deleteAccountWarning,
                    destructive: true,
                    error: problem,
                    primaryLabel: l.deleteAccount,
                    onPrimary: () {
                      if (f[0].text.trim().isEmpty) {
                        setLocal(() => problem = me.hasPassword
                            ? l.enterYourPassword
                            : l.enterTheCode);
                        return;
                      }
                      value = f[0].text;
                      Navigator.of(sheetCtx).pop();
                    },
                    secondaryLabel: l.cancel,
                    child: TextField(
                        controller: f[0],
                        obscureText: me.hasPassword,
                        textAlign: TextAlign.center,
                        decoration: InputDecoration(
                            hintText:
                                me.hasPassword ? l.password : l.sixDigitCode)),
                  );
                },
              ),
            ));
    if (value == null || !context.mounted) return;
    try {
      await app.account.deleteAccount(
          password: me.hasPassword ? value : null,
          code: me.hasPassword ? null : value);
      app.signOut(expired: false);
    } catch (e) {
      if (context.mounted) showMessage(context, errorMessage(e), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    final me = app.customer!;
    return Scaffold(
      appBar: AppBar(title: Text(l.securityAndLogin)),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        AppCard(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          child: Column(children: [
            MenuTile(
                icon: Icons.key_outlined,
                title: me.hasPassword ? l.changePassword : l.setPassword,
                onTap: () => _changePassword(context)),
            SwitchListTile(
              secondary: const Icon(Icons.shield_outlined),
              title: Text(l.twoStepVerification),
              subtitle:
                  Text(me.hasPassword ? l.twoStepHint : l.twoStepNeedsPassword),
              value: me.twoFactor,
              onChanged: me.hasPassword
                  ? (v) => _run(context, () async {
                        await app.account.setTwoFactor(v);
                        await app.reloadProfile();
                      }, l.settingSaved)
                  : null,
            ),
            MenuTile(
                icon: Icons.devices_outlined,
                title: l.signOutOtherDevices,
                onTap: () => _run(
                    context,
                    () async =>
                        app.replaceToken(await app.account.signOutEverywhere()),
                    l.signedOutEverywhere)),
          ]),
        ),
        SizedBox(height: 16),
        OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
                foregroundColor: context.tokens.danger,
                side: BorderSide(color: context.tokens.danger)),
            icon: const Icon(Icons.delete_outline),
            label: Text(l.deleteAccount),
            onPressed: () => _delete(context)),
      ]),
    );
  }
}
