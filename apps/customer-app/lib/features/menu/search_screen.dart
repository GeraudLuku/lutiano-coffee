import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_scope.dart';
import 'menu_item_list.dart';

/// Search the menu from Home: recent searches (kept on the phone) until something is typed, then the matching products of the chosen
/// sales point, or of the whole menu when none is chosen yet.
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _field = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _field.dispose();
    super.dispose();
  }

  void _search(String text) {
    final q = text.trim();
    setState(() => _query = q);
    if (q.isNotEmpty) AppScope.read(context).settings.rememberSearch(q);
  }

  void _pick(String q) {
    _field.text = q;
    _search(q);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final app = AppScope.of(context);
    final recent = app.settings.recentSearches;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        actions: const [SizedBox(width: 16)],
        title: TextField(
          controller: _field,
          autofocus: true,
          textInputAction: TextInputAction.search,
          onSubmitted: _search,
          // rebuilds so the clear button follows the text; emptying the field shows the recent searches again
          onChanged: (t) => setState(() {
            if (t.trim().isEmpty) _query = '';
          }),
          decoration: InputDecoration(
            hintText: l.searchProducts,
            border: InputBorder.none,
            filled: false,
            suffixIcon: _field.text.isEmpty
                ? null
                : IconButton(
                    tooltip: l.clear,
                    icon: const Icon(Icons.close),
                    onPressed: () {
                      _field.clear();
                      setState(() => _query = '');
                    }),
          ),
        ),
      ),
      body: _query.isEmpty
          ? ListView(children: [
              if (recent.isNotEmpty) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 8, 0),
                  child: Row(children: [
                    Expanded(
                        child: Text(l.recentSearches,
                            style:
                                const TextStyle(fontWeight: FontWeight.w800))),
                    TextButton(
                        onPressed: app.settings.clearSearches,
                        child: Text(l.clear)),
                  ]),
                ),
                for (final q in recent)
                  ListTile(
                      leading: const Icon(Icons.history),
                      title: Text(q),
                      onTap: () => _pick(q)),
              ],
            ])
          : MenuItemList(query: _query, emptyIcon: Icons.search_off),
    );
  }
}
