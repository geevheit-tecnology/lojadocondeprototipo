import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:loja_do_conde/main.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });
  test('maps stock and preserves an empty catalog without invented variants',
      () {
    final product = Product.fromApi(
        {'ID': 'empty', 'Name': 'Produto', 'PriceCents': 1000, 'Variants': []});
    expect(product.variants, isEmpty);
  });
  testWidgets('validates customer data before sending checkout',
      (tester) async {
    var calls = 0;
    final api = CatalogApiClient(httpClient: MockClient((request) async {
      calls++;
      return http.Response('{}', 500);
    }));
    final p = products.first;
    await tester.pumpWidget(MaterialApp(
        home: CheckoutPage(
            total: 12990,
            cart: [CartLine(product: p, variant: p.variants.first)],
            apiClient: api)));
    await tester.tap(find.text('Criar pedido'));
    await tester.pump();
    expect(find.text('Informe seu nome'), findsOneWidget);
    expect(calls, 0);
  });
  testWidgets('checkout sends actual items and saves receipt returned by API',
      (tester) async {
    final api = CatalogApiClient(httpClient: MockClient((request) async {
      expect(request.url.path, '/api/v1/orders');
      expect(request.headers['Idempotency-Key'], isNotEmpty);
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      expect(body['Items'][0]['ProductID'], products.first.id);
      return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'order': {'ID': 'order-1', 'Number': 'LC-1', 'TotalCents': 12990},
              'access_token': 'receipt-token'
            }
          }),
          201);
    }));
    final p = products.first;
    await tester.pumpWidget(MaterialApp(
        home: CheckoutPage(
            total: 12990,
            cart: [CartLine(product: p, variant: p.variants.first)],
            apiClient: api)));
    await tester.enterText(find.byType(TextFormField).at(0), 'Cliente');
    await tester.enterText(
        find.byType(TextFormField).at(1), 'cliente@example.com');
    await tester.enterText(find.byType(TextFormField).at(2), '11999999999');
    await tester.tap(find.text('Criar pedido'));
    await tester.pumpAndSettle();
    expect(find.text('Pedido registrado'), findsOneWidget);
    expect(find.text('LC-1'), findsOneWidget);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('conde_orders'), contains('receipt-token'));
  });
  testWidgets('cart quantity updates visible total', (tester) async {
    final p = products.first;
    final cart = [CartLine(product: p, variant: p.variants.first)];
    await tester.pumpWidget(MaterialApp(
        home: CartPage(cart: cart, total: 12990, onChanged: () {})));
    await tester.tap(find.byTooltip('Aumentar quantidade'));
    await tester.pump();
    expect(cart.first.quantity, 2);
    expect(find.text('2'), findsOneWidget);
  });
}
