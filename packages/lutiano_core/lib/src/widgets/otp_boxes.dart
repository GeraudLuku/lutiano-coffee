import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// A row of separate boxes, one per digit, for a code the person types (SMS code, pickup code).
///
/// A hidden text field does the typing, so the keyboard, paste and autofill work as for any field;
/// the boxes only show what is in [controller]. Tapping anywhere on the row brings the keyboard up.
class OtpBoxes extends StatefulWidget {
  const OtpBoxes({
    super.key,
    required this.controller,
    this.length = 6,
    this.autofocus = false,
    this.onChanged,
    this.onCompleted,
    this.onSubmitted,
  });

  final TextEditingController controller;
  final int length;
  final bool autofocus;
  final ValueChanged<String>? onChanged;

  /// Called once the last box is filled, by typing or by paste, so the code can be submitted without a tap.
  final ValueChanged<String>? onCompleted;
  final ValueChanged<String>? onSubmitted;

  @override
  State<OtpBoxes> createState() => _OtpBoxesState();
}

class _OtpBoxesState extends State<OtpBoxes> {
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_rebuild);
    _focus.addListener(_rebuild);
  }

  @override
  void didUpdateWidget(covariant OtpBoxes old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.removeListener(_rebuild);
      widget.controller.addListener(_rebuild);
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_rebuild);
    _focus.dispose();
    super.dispose();
  }

  void _rebuild() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final text = widget.controller.text;
    // The box that takes the next digit: the first empty one, or the last when the code is full.
    final current = text.length.clamp(0, widget.length - 1);
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => _focus.requestFocus(),
      child: Stack(alignment: Alignment.center, children: [
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          for (var i = 0; i < widget.length; i++) ...[
            if (i > 0) const SizedBox(width: 8),
            Container(
              width: 46,
              height: 56,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: tokens.surface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                    color: _focus.hasFocus && i == current
                        ? tokens.brand
                        : tokens.line,
                    width: _focus.hasFocus && i == current ? 2 : 1),
              ),
              child: Text(i < text.length ? text[i] : '',
                  style: const TextStyle(
                      fontSize: 24, fontWeight: FontWeight.w800)),
            ),
          ],
        ]),
        // Invisible, but it takes the focus, the keyboard and the paste.
        Opacity(
          opacity: 0,
          child: TextField(
            controller: widget.controller,
            focusNode: _focus,
            autofocus: widget.autofocus,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            maxLength: widget.length,
            onChanged: (value) {
              widget.onChanged?.call(value);
              if (value.length == widget.length) {
                widget.onCompleted?.call(value);
              }
            },
            onSubmitted: widget.onSubmitted,
            decoration: const InputDecoration(
                counterText: '', border: InputBorder.none),
          ),
        ),
      ]),
    );
  }
}
