import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import 'package:lutiano_core/lutiano_core.dart';
import '../../state/app_scope.dart';
import '../../widgets/widgets.dart';

/// Batch 8 · Screen 2 — Edit profile: photo and name; a new phone number is confirmed with a code sent to it. Email stays with the admin.
class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen>
    with SubmitState<EditProfileScreen> {
  late final TextEditingController _name =
      TextEditingController(text: AppScope.read(context).user!.fullName);

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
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
      await app.refreshContext();
      app.dataChanged();
    });
    if (ok && mounted) showMessage(context, context.l10n.photoUpdated);
  }

  Future<void> _save() async {
    final app = AppScope.read(context);
    final name = _name.text.trim();
    if (name.length < 2) {
      setState(() => error = context.l10n.enterYourName);
      return;
    }
    final ok = await submit(() async {
      app.user = await app.account.update(fullName: name);
      app.dataChanged();
    });
    if (ok && mounted) {
      showMessage(context, context.l10n.profileSaved);
      Navigator.pop(context);
    }
  }

  Future<void> _changePhone() async {
    final done = await showAppSheet<bool>(context,
        builder: (_) => const _PhoneChangeSheet());
    if (done == true && mounted) {
      setState(() {});
      showMessage(context, context.l10n.phoneChanged);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final user = app.user!;
    final l = context.l10n;
    final photo = app.api.mediaUrl(user.imageUrl);
    return Scaffold(
      appBar: AppBar(title: Text(l.editProfile)),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Center(
          child: Stack(children: [
            CircleAvatar(
              radius: 52,
              backgroundColor: context.tokens.brand,
              backgroundImage: photo == null ? null : NetworkImage(photo),
              child: photo != null
                  ? null
                  : Text(
                      user.firstName.isEmpty
                          ? '?'
                          : user.firstName[0].toUpperCase(),
                      style: TextStyle(
                          color: context.tokens.accent,
                          fontSize: 40,
                          fontWeight: FontWeight.w800)),
            ),
            Positioned(
              right: 0,
              bottom: 0,
              child: IconButton.filled(
                tooltip: l.changePhoto,
                onPressed: busy ? null : _photo,
                icon: Icon(Icons.photo_camera, size: 18),
                style: IconButton.styleFrom(
                    backgroundColor: context.tokens.accent,
                    foregroundColor: context.tokens.brand),
              ),
            ),
          ]),
        ),
        const SizedBox(height: 20),
        TextField(
            controller: _name,
            maxLength: 150,
            textCapitalization: TextCapitalization.words,
            decoration: InputDecoration(labelText: l.fullNameLabel)),
        AppCard(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          child: Column(children: [
            MenuTile(
                icon: Icons.phone_outlined,
                title: l.phone,
                subtitle: user.phone ?? l.notSet,
                onTap: _changePhone),
            MenuTile(
                icon: Icons.mail_outline, title: l.email, subtitle: user.email),
          ]),
        ),
        const SizedBox(height: 8),
        InfoNote(l.emailReadOnly),
        if (error != null) ...[const SizedBox(height: 12), ErrorBanner(error!)],
        const SizedBox(height: 16),
        FilledButton.icon(
          onPressed: busy ? null : _save,
          icon: const Icon(Icons.check),
          label: Text(busy ? l.saving : l.saveChanges),
        ),
      ]),
    );
  }
}

/// Asks for the new number, sends a code to it, and confirms the code. Pops true when the number changed.
class _PhoneChangeSheet extends StatefulWidget {
  const _PhoneChangeSheet();

  @override
  State<_PhoneChangeSheet> createState() => _PhoneChangeSheetState();
}

class _PhoneChangeSheetState extends State<_PhoneChangeSheet>
    with SubmitState<_PhoneChangeSheet> {
  final _phone = TextEditingController(), _code = TextEditingController();
  bool _sent = false;

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _next() async {
    final app = AppScope.read(context);
    if (!_sent) {
      if (!phoneValid(_phone.text)) {
        setState(() => error = context.l10n.enterValidPhone);
        return;
      }
      final ok =
          await submit(() => app.account.startPhoneChange(phoneValue(_phone)));
      if (ok && mounted) setState(() => _sent = true);
      return;
    }
    final ok = await submit(() async {
      app.user = await app.account.confirmPhone(_code.text.trim());
    });
    if (ok && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AppSheet(
      title: l.changePhone,
      icon: Icons.phone_outlined,
      body: _sent ? l.codeSentTo(phoneValue(_phone)) : null,
      error: error,
      busy: busy,
      primaryLabel: _sent ? l.confirm : l.sendPhoneCode,
      onPrimary: _next,
      secondaryLabel: l.cancel,
      child: _sent
          ? TextField(
              controller: _code,
              keyboardType: TextInputType.number,
              textAlign: TextAlign.center,
              decoration: InputDecoration(labelText: l.confirmationCode))
          : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(l.newPhoneLabel,
                  style: TextStyle(
                      color: context.tokens.brand, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              PhoneField(
                  controller: _phone,
                  hint: '6XX XXX XXX',
                  invalidMessage: l.enterValidPhone,
                  autofocus: true),
            ]),
    );
  }
}
