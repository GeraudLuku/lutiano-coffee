import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/state/cart_controller.dart';

import '../support/fakes.dart';

CartLine _line({int quantity = 1}) {
  final item = MenuItem.fromJson(cappuccino);
  return CartLine.of(item,
      size: item.sizes.firstWhere((s) => s.id == 'v1'),
      addons: item.addons,
      quantity: quantity);
}

/// A cart that saves into [saved] after every change, the way the app does.
CartController _cart(List<String?> saved) =>
    CartController(onChanged: (json) => saved.add(json));

void main() {
  test('a saved cart comes back with its lines, sales point and checkout key',
      () {
    final saved = <String?>[];
    final cart = _cart(saved)..bindTo('op1', 'Bonapriso');
    cart.add(_line(quantity: 2));
    final key = cart.checkoutKey;

    final restored = CartController()..restore(saved.last);
    expect(restored.salesPointId, 'op1');
    expect(restored.salesPointName, 'Bonapriso');
    expect(restored.count, 2);
    expect(restored.lines.single.key, cart.lines.single.key,
        reason: 'the product, size and add-ons survive a save');
    expect(restored.checkoutKey, key, reason: 'a retry reuses the same key');
  });

  test(
      'the checkout key is saved when it is made, so a retry after a restart reuses it',
      () {
    final saved = <String?>[];
    final cart = _cart(saved)..bindTo('op1', 'Bonapriso');
    cart.add(_line());
    final key = cart.checkoutKey;
    expect(saved.last, contains(key));
  });

  test('an empty guest cart saves nothing', () {
    final saved = <String?>[];
    final cart = _cart(saved);
    cart.add(_line());
    cart.setQuantity(cart.lines.single.key, 0);
    expect(saved.last, isNull);
  });

  test('a guest cart is taken over by the account that signs in', () {
    final cart = CartController()..bindTo('op1', 'Bonapriso');
    cart.add(_line());
    cart.adopt('account-a');
    expect(cart.owner, 'account-a');
    expect(cart.isEmpty, isFalse);
    expect(cart.salesPointId, 'op1');
  });

  test('another account never gets a cart that belongs to someone else', () {
    final cart = CartController()..bindTo('op1', 'Bonapriso');
    cart.adopt('account-a');
    cart.add(_line());
    cart.adopt('account-b');
    expect(cart.owner, 'account-b');
    expect(cart.isEmpty, isTrue);
    expect(cart.salesPointId, isNull);
  });

  test('sign-out clears the cart and returns the phone to a guest', () {
    final cart = CartController()..bindTo('op1', 'Bonapriso');
    cart.adopt('account-a');
    cart.add(_line());
    cart.reset();
    expect(cart.isEmpty, isTrue);
    expect(cart.owner, CartController.guest);
    expect(cart.salesPointId, isNull);
  });

  test(
      'without a session a saved account cart is dropped but a guest cart stays',
      () {
    final accountCart = CartController()..bindTo('op1', 'Bonapriso');
    accountCart.adopt('account-a');
    accountCart.add(_line());
    accountCart.dropAccountCart();
    expect(accountCart.isEmpty, isTrue);

    final guestCart = CartController()..bindTo('op1', 'Bonapriso');
    guestCart.add(_line());
    guestCart.dropAccountCart();
    expect(guestCart.isEmpty, isFalse);
  });

  test('a damaged save is ignored rather than breaking the app', () {
    final cart = CartController()..restore('{not json');
    expect(cart.isEmpty, isTrue);
    expect(cart.owner, CartController.guest);
  });

  test('after an order the lines go but the sales point stays', () {
    final cart = CartController()..bindTo('op1', 'Bonapriso');
    cart.add(_line());
    cart.clear();
    expect(cart.isEmpty, isTrue);
    expect(cart.salesPointId, 'op1');
  });
}
