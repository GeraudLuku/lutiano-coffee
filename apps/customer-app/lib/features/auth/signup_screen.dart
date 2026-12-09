import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_scope.dart';
import '../../core/config.dart';
import 'auth_widgets.dart';
import 'code_screen.dart';

/// Create an account with only a name and a phone number, confirmed by an SMS code. Email and password can be added later.
class SignUpScreen extends StatefulWidget {
  const SignUpScreen({super.key});

  @override
  State<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends State<SignUpScreen>
    with SubmitState<SignUpScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  bool _terms = false;
  bool _termsError = false;

  @override
  void dispose() {
    for (final c in [_name, _phone]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _termsError = !_terms);
    if (!_form.currentState!.validate() || !_terms) return;
    final app = AppScope.read(context);
    final phone = phoneValue(_phone);
    final language = Localizations.localeOf(context).languageCode;
    Analytics.log('authentication_started', {'method': 'sign_up'});
    final ok = await submit(() => app.auth
        .signUp(fullName: _name.text.trim(), phone: phone, language: language));
    if (!ok || !mounted) return;
    await Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => CodeScreen(
            phoneHint: phone,
            verifyLabel: context.l10n.verifyAccount,
            onVerify: (code) => app.auth.verifySignUp(phone, code),
            onResend: () => app.auth.signUp(
                fullName: _name.text.trim(), phone: phone, language: language),
            onVerified: () => Analytics.log('customer_registered'))));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AuthScaffold(
      showBack: true,
      child: Form(
        key: _form,
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(l.createYourAccount,
              style:
                  const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
          Text(l.signUpHint, style: TextStyle(color: context.tokens.muted)),
          const SizedBox(height: 18),
          TextFormField(
            controller: _name,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(
                hintText: l.fullName,
                prefixIcon: const Icon(Icons.person_outline)),
            validator: (v) =>
                (v == null || v.trim().length < 2) ? l.enterYourName : null,
          ),
          const SizedBox(height: 12),
          PhoneField(
              controller: _phone,
              hint: context.l10n.phoneNumber,
              invalidMessage: context.l10n.enterValidPhone,
              textInputAction: TextInputAction.done),
          const SizedBox(height: 8),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Checkbox(
                value: _terms,
                onChanged: (v) => setState(() => _terms = v ?? false)),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Wrap(children: [
                  Text('${l.iAgreeTo} '),
                  legalLink(context, l.termsOfUse, AppConfig.termsUrl),
                  Text(' ${l.and} '),
                  legalLink(context, l.privacyPolicy, AppConfig.privacyUrl),
                ]),
              ),
            ),
          ]),
          if (_termsError)
            Text(l.acceptTermsToContinue,
                style: TextStyle(color: context.tokens.danger, fontSize: 12.5)),
          const SizedBox(height: 12),
          if (error != null) ErrorBanner(error!),
          FilledButton(
              onPressed: busy ? null : _submit,
              child: Text(busy ? l.pleaseWait : l.createAccount)),
        ]),
      ),
    );
  }
}
