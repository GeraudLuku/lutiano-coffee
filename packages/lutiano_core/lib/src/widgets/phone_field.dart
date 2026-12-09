import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// A Cameroonian mobile number: the flag and +237 prefix, then 9 digits starting with 6.
/// The hint and the error text come from the app, so each app's translations are used.
class PhoneField extends StatelessWidget {
  const PhoneField({
    super.key,
    required this.controller,
    required this.hint,
    required this.invalidMessage,
    this.textInputAction = TextInputAction.next,
    this.autofocus = false,
  });

  final TextEditingController controller;
  final String hint;
  final String invalidMessage;
  final TextInputAction textInputAction;
  final bool autofocus;

  @override
  Widget build(BuildContext context) => TextFormField(
        controller: controller,
        autofocus: autofocus,
        keyboardType: TextInputType.phone,
        textInputAction: textInputAction,
        autofillHints: const [AutofillHints.telephoneNumberNational],
        inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9 ]'))],
        decoration: InputDecoration(
          hintText: hint,
          prefixIcon: const Padding(
            padding: EdgeInsets.only(left: 12, right: 8),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              _CameroonFlag(),
              SizedBox(width: 8),
              Text('+237', style: TextStyle(fontWeight: FontWeight.w700)),
              SizedBox(width: 8),
              SizedBox(height: 22, child: VerticalDivider(width: 1)),
            ]),
          ),
        ),
        validator: (v) => phoneValid(v) ? null : invalidMessage,
      );
}

class _CameroonFlag extends StatelessWidget {
  const _CameroonFlag();

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(3),
        child: SizedBox(
          width: 22,
          height: 16,
          child: Stack(
              fit: StackFit.expand,
              alignment: Alignment.center,
              children: [
                Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(child: ColoredBox(color: context.tokens.flagGreen)),
                      Expanded(child: ColoredBox(color: context.tokens.flagRed)),
                      Expanded(child: ColoredBox(color: context.tokens.flagYellow)),
                    ]),
                Icon(Icons.star, size: 9, color: context.tokens.flagYellow),
              ]),
        ),
      );
}

bool phoneValid(String? v) =>
    RegExp(r'^6\d{8}$').hasMatch((v ?? '').replaceAll(' ', ''));

/// The number as the API wants it.
String phoneValue(TextEditingController c) =>
    '+237${c.text.replaceAll(' ', '')}';
