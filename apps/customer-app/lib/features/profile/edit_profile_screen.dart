import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import 'package:intl/intl.dart';

import '../../state/app_scope.dart';
import 'profile_widgets.dart';

/// Photo, name, email, birth date, marketing consent and the phone number (changed with an SMS code).
class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen>
    with SubmitState<EditProfileScreen> {
  final _form = GlobalKey<FormState>();
  late final _name =
      TextEditingController(text: AppScope.read(context).customer!.fullName);
  late final _email =
      TextEditingController(text: AppScope.read(context).customer!.email ?? '');
  late bool _marketing = AppScope.read(context).customer!.marketingConsent;

  /// yyyy-MM-dd, as the API keeps it; null when not given.
  late String? _birthDate = AppScope.read(context).customer!.birthDate;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    final app = AppScope.read(context);
    final me = app.customer!;
    final ok = await submit(() async {
      await app.account.update(
          fullName: _name.text.trim(),
          language: me.language,
          email: _email.text.trim().isEmpty ? null : _email.text.trim(),
          birthDate: _birthDate,
          marketingConsent: _marketing);
      await app.reloadProfile();
    });
    if (!ok || !mounted) return;
    Analytics.log('profile_updated');
    showMessage(context, context.l10n.profileSaved);
  }

  Future<void> _photo() async {
    final app = AppScope.read(context);
    final picked = await pickImage(context);
    if (picked == null || !mounted) return;
    if (picked.bytes.length > maxImageBytes) {
      showMessage(context, context.l10n.fileTooBig, error: true);
      return;
    }
    final ok = await submit(() async {
      await app.account
          .uploadPhoto(picked.bytes, picked.name, picked.contentType);
      await app.reloadProfile();
    });
    if (!ok || !mounted) return;
    Analytics.log('profile_updated', {'field': 'photo'});
    showMessage(context, context.l10n.photoUpdated);
  }

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final current = DateTime.tryParse(_birthDate ?? '');
    final picked = await showDatePicker(
        context: context,
        initialDate: current ?? DateTime(now.year - 25),
        firstDate: DateTime(now.year - 100),
        lastDate: now);
    if (picked != null) {
      setState(() => _birthDate = DateFormat('yyyy-MM-dd').format(picked));
    }
  }

  Future<void> _changePhone() async {
    final l = context.l10n;
    final app = AppScope.read(context);
    var sent = false;
    var busy = false;
    String? problem;
    await showAppSheet<void>(context,
        builder: (sheetCtx) => DialogFields(
              count: 2,
              builder: (_, f) => StatefulBuilder(
                builder: (ctx, setLocal) => AppSheet(
                  title: l.changePhoneNumber,
                  icon: Icons.phone_outlined,
                  body: sent ? l.enterCodeSentTo('+237 ${f[0].text}') : null,
                  busy: busy,
                  error: problem,
                  primaryLabel: sent ? l.verify : l.sendCode,
                  onPrimary: () async {
                    if (!sent) {
                      if (!phoneValid(f[0].text)) {
                        setLocal(() => problem = l.enterValidPhone);
                        return;
                      }
                      setLocal(() {
                        busy = true;
                        problem = null;
                      });
                      try {
                        await app.account.startPhoneChange(phoneValue(f[0]));
                        setLocal(() {
                          sent = true;
                          busy = false;
                        });
                      } catch (e) {
                        setLocal(() {
                          problem = errorMessage(e);
                          busy = false;
                        });
                      }
                      return;
                    }
                    setLocal(() {
                      busy = true;
                      problem = null;
                    });
                    try {
                      await app.account.confirmPhoneChange(f[1].text.trim());
                      await app.reloadProfile();
                      if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
                    } catch (e) {
                      setLocal(() {
                        problem = errorMessage(e);
                        busy = false;
                      });
                    }
                  },
                  secondaryLabel: l.cancel,
                  child: sent
                      ? TextField(
                          controller: f[1],
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
                          maxLength: 6,
                          decoration: InputDecoration(hintText: l.sixDigitCode))
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                              Text(l.newPhoneNumber,
                                  style: TextStyle(
                                      color: context.tokens.brand,
                                      fontWeight: FontWeight.w700)),
                              const SizedBox(height: 8),
                              PhoneField(
                                controller: f[0],
                                hint: '6XX XXX XXX',
                                invalidMessage: l.enterValidPhone,
                                autofocus: true,
                              ),
                            ]),
                ),
              ),
            ));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final me = AppScope.of(context).customer!;
    return Scaffold(
      appBar: AppBar(title: Text(l.accountDetails)),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          Center(
            child: Column(children: [
              CustomerAvatar(customer: me, size: 88),
              TextButton.icon(
                  onPressed: busy ? null : _photo,
                  icon: const Icon(Icons.photo_camera_outlined),
                  label: Text(l.changePhoto)),
            ]),
          ),
          const SizedBox(height: 8),
          TextFormField(
            controller: _name,
            textCapitalization: TextCapitalization.words,
            decoration: InputDecoration(labelText: l.fullName),
            validator: (v) =>
                (v == null || v.trim().length < 2) ? l.enterYourName : null,
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            decoration: InputDecoration(labelText: l.emailOptional),
            validator: (v) => (v == null || v.trim().isEmpty || v.contains('@'))
                ? null
                : l.enterValidEmail,
          ),
          const SizedBox(height: 4),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.cake_outlined),
            title: Text(l.birthDateOptional),
            subtitle: _birthDate == null
                ? null
                : Text(DateFormat.yMMMMd()
                    .format(DateTime.tryParse(_birthDate!) ?? DateTime.now())),
            trailing: _birthDate == null
                ? const Icon(Icons.chevron_right)
                : IconButton(
                    tooltip: l.clear,
                    icon: const Icon(Icons.close),
                    onPressed: () => setState(() => _birthDate = null)),
            onTap: _pickBirthDate,
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(l.phoneNumber),
            subtitle: Text(me.phone),
            trailing:
                TextButton(onPressed: _changePhone, child: Text(l.change)),
          ),
          SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: _marketing,
              onChanged: (v) => setState(() => _marketing = v),
              title: Text(l.receiveOffers),
              subtitle: Text(l.receiveOffersHint)),
          const SizedBox(height: 12),
          if (error != null) ErrorBanner(error!),
          FilledButton(
              onPressed: busy ? null : _save,
              child: Text(busy ? l.pleaseWait : l.saveChanges)),
        ]),
      ),
    );
  }
}
