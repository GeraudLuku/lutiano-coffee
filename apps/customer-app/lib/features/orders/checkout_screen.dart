import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/config.dart';
import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../cart/switch_sales_point.dart';
import '../rewards/loyalty_qr_screen.dart';
import '../web/web_page_screen.dart';
import 'order_placed_screen.dart';

/// Checkout: review the order, choose how to pay (cash at the sales point for now), add a note and place it.
/// A guest gives a first name and a number on this page; the SMS code that follows signs them in, and the order is placed.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen>
    with SubmitState<CheckoutScreen> {
  final _note = TextEditingController();
  final _scroll = ScrollController();

  /// About how many points this order earns (the cart cannot change on this screen, so it is asked once).
  Future<int>? _points;

  // the guest's details, used only while signed out
  final _guestForm = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _code = TextEditingController();
  bool _terms = false;
  bool _codeSent = false;
  String _sentTo = '';

  @override
  void initState() {
    super.initState();
    Analytics.log('checkout_started');
  }

  @override
  void dispose() {
    _note.dispose();
    _scroll.dispose();
    _name.dispose();
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  /// Asks for the SMS code. The server gives the same answer for a known and a new number.
  Future<void> _requestCode(String name, String phone) async {
    final app = AppScope.read(context);
    final language = Localizations.localeOf(context).languageCode;
    final ok = await submit(() => app.auth
        .checkoutRequest(firstName: name, phone: phone, language: language));
    if (!mounted) return;
    if (!ok) {
      _scrollToBottom();
      return;
    }
    setState(() {
      _codeSent = true;
      _sentTo = phone;
    });
  }

  Future<void> _sendCode() async {
    // the action takes over from typing: the keyboard closes and no field keeps focus
    FocusScope.of(context).unfocus();
    if (!_guestForm.currentState!.validate() || !_terms) {
      setState(() {});
      _scrollToBottom();
      return;
    }
    await _requestCode(_name.text.trim(), phoneValue(_phone));
  }

  /// Scrolls to the end of the page, where the guest card and the error banner sit, once the new layout is drawn.
  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scroll.hasClients) return;
      _scroll.animateTo(_scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300), curve: Curves.easeOut);
    });
  }

  /// The code signs the guest in (the account is created for a new number), then the order is placed on it.
  Future<void> _confirmCode() async {
    if (_code.text.length != 6) return;
    FocusScope.of(context).unfocus();
    final app = AppScope.read(context);
    final ok = await submit(() async {
      final step = await app.auth.checkoutVerify(_sentTo, _code.text);
      Analytics.log('phone_verified', {'at': 'checkout'});
      if (step is SignedIn) await app.startSession(step);
    });
    if (!mounted) return;
    if (!ok) {
      _scrollToBottom();
      return;
    }
    if (!app.signedIn) return;
    await _place();
  }

  Future<void> _place() async {
    final app = AppScope.read(context);
    if (!app.signedIn) return;
    final point = app.salesPoint;
    if (point == null) {
      // e.g. a cart kept from an earlier visit while offline: say where to pick it up first, then place it
      await pickSalesPoint(context, app);
      return;
    }
    if (app.cart.isEmpty) return;
    Order? order;
    // the key stays the same while the cart does: a retry after a lost answer returns the order already placed
    final ok = await submit(() async => order = await app.orders.place(
        operationId: point.id,
        lines: app.cart.lines,
        key: app.cart.checkoutKey,
        note: _note.text.trim()));
    if (!mounted) return;
    if (!ok || order == null) {
      _scrollToBottom();
      return;
    }
    final placed = order!;
    Analytics.log('checkout_completed', {'total_xaf': placed.totalXaf});
    app.cart.clear();
    app.ordersChanged();
    await Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => OrderPlacedScreen(order: placed)));
  }

  /// An underlined link that opens the page in the app's own browser, without the 48-pixel row of a full tap target.
  Widget _legalLink(String label, String url) => InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => WebPageScreen(title: label, url: url))),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Text(label,
              style: TextStyle(
                  color: context.tokens.info,
                  decoration: TextDecoration.underline)),
        ),
      );

  /// The guest's details on the checkout page: first name, number and terms, then the code sent by SMS.
  Widget _guestDetails(BuildContext context) {
    final l = context.l10n;
    final t = context.tokens;
    return AppCard(
      child: Form(
        key: _guestForm,
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(_codeSent ? l.verifyYourPhone : l.checkoutSignInTitle,
              style:
                  const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(height: 4),
          Text(_codeSent ? l.enterCodeSentTo(_sentTo) : l.checkoutSignInMessage,
              style: TextStyle(color: t.muted, fontSize: 13)),
          const SizedBox(height: 14),
          if (!_codeSent) ...[
            TextFormField(
              controller: _name,
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.next,
              decoration: InputDecoration(
                  hintText: l.firstName,
                  prefixIcon: const Icon(Icons.person_outline)),
              validator: (v) =>
                  (v == null || v.trim().length < 2) ? l.enterYourName : null,
            ),
            const SizedBox(height: 12),
            PhoneField(
                controller: _phone,
                hint: l.phoneNumber,
                invalidMessage: l.enterValidPhone,
                textInputAction: TextInputAction.done),
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Checkbox(
                  value: _terms,
                  onChanged: (v) => setState(() => _terms = v ?? false)),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // the two names are links to the pages, opened inside the app
                        Wrap(
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              Text('${l.iAgreeTo} '),
                              _legalLink(l.termsOfUse, AppConfig.termsUrl),
                              Text(' ${l.and} '),
                              _legalLink(l.privacyPolicy, AppConfig.privacyUrl),
                            ]),
                        if (!_terms && _guestForm.currentState != null)
                          Text(l.acceptTermsToContinue,
                              style: TextStyle(color: t.danger)),
                      ]),
                ),
              ),
            ]),
          ] else ...[
            OtpBoxes(
              controller: _code,
              autofocus: true,
              onChanged: (_) => setState(() {}),
              onCompleted: (_) {
                if (!busy) _confirmCode();
              },
              onSubmitted: (_) => _confirmCode(),
            ),
            TextButton(
                onPressed: busy
                    ? null
                    : () => _requestCode(_name.text.trim(), _sentTo),
                child: Text(l.resendCode)),
          ],
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final cart = app.cart;
    final l = context.l10n;
    final point = app.salesPoint;
    final me = app.customer;
    if (me != null) {
      _points ??= app.loyalty.estimate(cart.totalXaf).catchError((_) => 0);
    }

    // the bottom button follows the steps: place the order, or for a guest send the code, then confirm it
    final String label;
    final VoidCallback? action;
    if (app.signedIn) {
      label = busy ? l.placingOrder : l.placeOrder;
      action = busy || cart.isEmpty ? null : () => _place();
    } else if (!_codeSent) {
      label = busy ? l.pleaseWait : l.sendCode;
      action = busy ? null : () => _sendCode();
    } else {
      label = busy ? l.verifying : l.verify;
      action = busy || _code.text.length != 6 ? null : () => _confirmCode();
    }

    return Scaffold(
      appBar: AppBar(title: Text(l.checkout)),
      body:
          ListView(controller: _scroll, padding: EdgeInsets.all(16), children: [
        if (me != null) ...[
          AppCard(
            color: context.tokens.accentSoft,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            onTap: () => showLoyaltyQrSheet(context, me),
            child: Row(children: [
              Icon(Icons.qr_code_2, size: 28, color: context.tokens.brand),
              const SizedBox(width: 12),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    FutureBuilder<int>(
                        future: _points,
                        builder: (context, s) => Text(
                            (s.data ?? 0) > 0
                                ? l.aboutPointsEarned(s.data!)
                                : l.earnLoyaltyPoints,
                            style:
                                const TextStyle(fontWeight: FontWeight.w800))),
                    Text(l.loyaltyCardHint,
                        style: TextStyle(
                            color: context.tokens.muted, fontSize: 12.5)),
                  ])),
              Icon(Icons.chevron_right, color: context.tokens.brand),
            ]),
          ),
          SizedBox(height: 10),
        ],
        AppCard(
            color: context.tokens.accentSoft,
            onTap: point == null ? () => pickSalesPoint(context, app) : null,
            child: Row(children: [
              const Icon(Icons.storefront_outlined),
              const SizedBox(width: 10),
              Expanded(
                  child: point == null
                      ? Text(l.checkoutChooseSalesPoint,
                          style: const TextStyle(fontWeight: FontWeight.w800))
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                              Text(l.checkoutPickupAt,
                                  style: TextStyle(
                                      color: context.tokens.muted,
                                      fontSize: 12.5)),
                              Text(point.name,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w800)),
                              if (point.place.isNotEmpty)
                                Text(point.place,
                                    style: TextStyle(
                                        color: context.tokens.muted,
                                        fontSize: 12.5)),
                            ])),
              if (point == null)
                Icon(Icons.chevron_right, color: context.tokens.brand),
            ])),
        const SizedBox(height: 10),
        SectionLabel(l.orderReview),
        AppCard(
          child: Column(children: [
            for (final line in cart.lines)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ProductImage(url: line.imageUrl, size: 40, radius: 8),
                      const SizedBox(width: 10),
                      Text('${line.quantity}×  ',
                          style: const TextStyle(fontWeight: FontWeight.w800)),
                      Expanded(
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                            Text(
                                line.sizeName == null
                                    ? line.name
                                    : '${line.name} · ${line.sizeName}',
                                style: const TextStyle(
                                    fontWeight: FontWeight.w700)),
                            if (line.addons.isNotEmpty)
                              Text(
                                  '+ ${line.addons.map((a) => a.name).join(', ')}',
                                  style: TextStyle(
                                      color: context.tokens.muted,
                                      fontSize: 12.5)),
                          ])),
                      Text(xaf(line.totalXaf)),
                    ]),
              ),
            const Divider(),
            InfoRow(l.totalToPay, xaf(cart.totalXaf), bold: true),
          ]),
        ),
        SectionLabel(l.paymentMethod),
        AppCard(
          child: Column(children: [
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading:
                  Icon(Icons.payments_outlined, color: context.tokens.success),
              title: Text(l.cashAtSalesPoint),
              subtitle: Text(l.payAtTheCounter),
              trailing: Icon(Icons.radio_button_checked,
                  color: context.tokens.accent),
            ),
            ListTile(
              enabled: false,
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.phone_android),
              title: const Text('MTN MoMo · Orange Money'),
              subtitle: Text(l.comingSoon),
            ),
          ]),
        ),
        const SizedBox(height: 12),
        TextField(
            controller: _note,
            maxLength: 200,
            maxLines: 2,
            decoration: InputDecoration(
                labelText: l.noteForTheSeller, hintText: l.noteHint)),
        InfoNote(l.confirmedBySeller),
        const SizedBox(height: 12),
        // a guest confirms the number last, just above the button that sends the code
        if (!app.signedIn) ...[
          _guestDetails(context),
          const SizedBox(height: 10),
        ],
        if (error != null) ErrorBanner(error!),
      ]),
      bottomNavigationBar: SafeArea(
        child: Padding(
            padding: const EdgeInsets.all(12),
            child: FilledButton(onPressed: action, child: Text(label))),
      ),
    );
  }
}
