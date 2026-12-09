import 'package:material_ui/material_ui.dart';

import 'package:lutiano_core/lutiano_core.dart';
import '../../state/app_scope.dart';
import '../../widgets/widgets.dart';
import '../../core/l10n.dart';

/// Lets a seller assigned to several operations choose which one they are selling for.
Future<void> showOperationPicker(BuildContext context) async {
  final app = AppScope.read(context);
  final l = context.l10n;
  final id = await showChoiceSheet<String>(context,
      title: l.chooseSalesOperation,
      body: l.switchingEmptiesTheCurrentCart,
      icon: Icons.storefront_outlined,
      options: [
        for (final op in app.operations)
          ChoiceOption(
              value: op.id,
              title: op.name,
              subtitle: '${op.type.label(l)} · ${op.code}',
              selected: op.id == app.operation?.id),
      ]);
  if (id == null) return;
  app.selectOperation(app.operations.firstWhere((o) => o.id == id));
}
