import 'dart:convert';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'dart:math';

void main() {
  runApp(const LojaDoCondeApp());
}

class LojaDoCondeApp extends StatelessWidget {
  const LojaDoCondeApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Loja do Conde',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      home: const StoreShell(),
    );
  }
}

class AppTheme {
  static ThemeData light() {
    const primary = Color(0xFF1F3A5F);
    const secondary = Color(0xFFB98B5B);
    return ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: primary,
        primary: primary,
        secondary: secondary,
        surface: Colors.white,
        error: const Color(0xFFC2413A),
      ),
      scaffoldBackgroundColor: const Color(0xFFF7F5F0),
      useMaterial3: true,
      textTheme: const TextTheme(
        headlineMedium: TextStyle(fontWeight: FontWeight.w700),
        titleMedium: TextStyle(fontWeight: FontWeight.w600),
        bodyMedium: TextStyle(height: 1.35),
      ),
    );
  }
}

class Product {
  const Product({
    required this.id,
    required this.name,
    required this.slug,
    required this.brand,
    required this.description,
    required this.priceCents,
    this.promotionalCents,
    required this.imageUrl,
    required this.variants,
  });

  final String id;
  final String name;
  final String slug;
  final String brand;
  final String description;
  final int priceCents;
  final int? promotionalCents;
  final String imageUrl;
  final List<ProductVariant> variants;

  int get effectivePrice => promotionalCents ?? priceCents;

  factory Product.fromApi(Map<String, dynamic> json) {
    final images = _asList(json['Images'] ?? json['images']);
    final variants = _asList(json['Variants'] ?? json['variants'])
        .map((item) => ProductVariant.fromApi(_asMap(item)))
        .where((variant) => variant.id.isNotEmpty)
        .toList();

    return Product(
      id: _asString(json['ID'] ?? json['id']),
      name: _asString(json['Name'] ?? json['name']),
      slug: _asString(json['Slug'] ?? json['slug']),
      brand: _asString(
        json['Brand'] ?? json['brand'],
        fallback: 'Loja do Conde',
      ),
      description: _asString(json['Description'] ?? json['description']),
      priceCents: _asInt(
        json['PriceCents'] ?? json['price_cents'] ?? json['priceCents'],
      ),
      promotionalCents: _asNullableInt(
        json['PromotionalCents'] ??
            json['promotional_cents'] ??
            json['promotionalCents'],
      ),
      imageUrl: _imageFromApi(images),
      variants: variants,
    );
  }
}

class ProductVariant {
  const ProductVariant({
    required this.id,
    required this.label,
    required this.stock,
    this.priceCents,
  });

  final String id;
  final String label;
  final int stock;
  final int? priceCents;

  factory ProductVariant.fromApi(Map<String, dynamic> json) {
    final color = _asString(json['Color'] ?? json['color']);
    final size = _asString(json['Size'] ?? json['size']);
    final model = _asString(json['Model'] ?? json['model']);
    final label =
        [color, size, model].where((part) => part.isNotEmpty).join(' / ');
    return ProductVariant(
      id: _asString(json['ID'] ?? json['id']),
      label: label.isEmpty
          ? _asString(json['SKU'] ?? json['sku'], fallback: 'Unico')
          : label,
      stock: _asInt(json['Stock'] ?? json['stock']),
      priceCents: _asNullableInt(json['PriceCents'] ?? json['price_cents']),
    );
  }
}

const products = [
  Product(
    id: 'prod_camisa_linho',
    name: 'Camisa de Linho Conde',
    slug: 'camisa-de-linho-conde',
    brand: 'Conde',
    description: 'Camisa leve para ocasioes casuais e sociais.',
    priceCents: 15990,
    promotionalCents: 12990,
    imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c',
    variants: [
      ProductVariant(id: 'var_cam_p', label: 'Off white / P', stock: 8),
      ProductVariant(id: 'var_cam_m', label: 'Off white / M', stock: 4),
    ],
  ),
  Product(
    id: 'prod_perfume_noir',
    name: 'Perfume Noir 100ml',
    slug: 'perfume-noir-100ml',
    brand: 'Maison Conde',
    description: 'Fragrancia amadeirada intensa.',
    priceCents: 21990,
    imageUrl: 'https://images.unsplash.com/photo-1541643600914-78b084683601',
    variants: [ProductVariant(id: 'var_perf_100', label: '100ml', stock: 12)],
  ),
];

class CatalogApiClient {
  CatalogApiClient({
    http.Client? httpClient,
    this.baseUrl = const String.fromEnvironment(
      'API_BASE_URL',
      defaultValue: 'http://127.0.0.1:8080',
    ),
  }) : _httpClient = httpClient ?? http.Client();

  final http.Client _httpClient;
  final String baseUrl;

  Future<dynamic> request(String path,
      {String method = 'GET',
      String? token,
      Map<String, String> headers = const {},
      Map<String, dynamic>? body}) async {
    final uri =
        Uri.parse('${baseUrl.replaceFirst(RegExp(r'/$'), '')}/api/v1$path');
    final allHeaders = {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
      ...headers
    };
    final response = await (method == 'POST'
            ? _httpClient.post(uri, headers: allHeaders, body: jsonEncode(body))
            : _httpClient.get(uri, headers: allHeaders))
        .timeout(const Duration(seconds: 15));
    final payload = _asMap(jsonDecode(response.body));
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        payload['success'] != true) {
      throw CatalogApiException(_asString(_asMap(payload['error'])['message'],
          fallback: 'Nao foi possivel concluir a operacao.'));
    }
    return payload['data'];
  }

  Future<List<Product>> listProducts({String query = ''}) async {
    final uri = Uri.parse('$baseUrl/api/v1/products').replace(queryParameters: {
      if (query.trim().isNotEmpty) 'q': query.trim(),
      'page_size': '24',
    });
    final response =
        await _httpClient.get(uri).timeout(const Duration(seconds: 4));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw const CatalogApiException('Nao foi possivel carregar o catalogo');
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic> || payload['success'] != true) {
      throw const CatalogApiException('Resposta invalida do catalogo');
    }
    final data = _asList(payload['data']);
    return data
        .map((item) => Product.fromApi(_asMap(item)))
        .where((product) => product.id.isNotEmpty)
        .toList();
  }
}

class CatalogApiException implements Exception {
  const CatalogApiException(this.message);

  final String message;

  @override
  String toString() => message;
}

class CartLine {
  CartLine({required this.product, required this.variant, this.quantity = 1});

  final Product product;
  final ProductVariant variant;
  int quantity;

  int get total => (variant.priceCents ?? product.effectivePrice) * quantity;
}

class StoreShell extends StatefulWidget {
  const StoreShell({super.key});

  @override
  State<StoreShell> createState() => _StoreShellState();
}

class _StoreShellState extends State<StoreShell> {
  final apiClient = CatalogApiClient();
  final cart = <CartLine>[];
  Timer? searchDebounce;
  List<Product> catalog = [];
  bool loadingCatalog = true;
  String? catalogWarning;
  String query = '';

  int get cartTotal => cart.fold(0, (sum, line) => sum + line.total);

  @override
  void initState() {
    super.initState();
    loadCatalog();
    restoreCart();
  }

  @override
  void dispose() {
    searchDebounce?.cancel();
    super.dispose();
  }

  Future<void> loadCatalog() async {
    setState(() {
      loadingCatalog = true;
      catalogWarning = null;
    });
    try {
      final remoteProducts = await apiClient.listProducts(query: query);
      if (!mounted) return;
      setState(() {
        catalog = remoteProducts;
        loadingCatalog = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        catalog = [];
        loadingCatalog = false;
        catalogWarning =
            'Catalogo indisponivel. Verifique sua conexao e tente novamente.';
      });
    }
  }

  Future<void> restoreCart() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = jsonDecode(prefs.getString('conde_cart') ?? '[]');
      final restored = <CartLine>[];
      for (final value in _asList(saved)) {
        final map = _asMap(value);
        final product = Product.fromApi(_asMap(map['product']));
        final variant = ProductVariant.fromApi(_asMap(map['variant']));
        final quantity = _asInt(map['quantity']);
        if (product.id.isNotEmpty && variant.id.isNotEmpty && quantity > 0) {
          restored.add(
              CartLine(product: product, variant: variant, quantity: quantity));
        }
      }
      if (mounted && cart.isEmpty) setState(() => cart.addAll(restored));
    } catch (_) {/* A corrupt local cart must not prevent catalog access. */}
  }

  Future<void> saveCart() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
          'conde_cart',
          jsonEncode(cart
              .map((line) => {
                    'product': {
                      'ID': line.product.id,
                      'Name': line.product.name,
                      'Slug': line.product.slug,
                      'Brand': line.product.brand,
                      'Description': line.product.description,
                      'PriceCents': line.product.priceCents,
                      'PromotionalCents': line.product.promotionalCents,
                      'Images': [
                        {'URL': line.product.imageUrl}
                      ]
                    },
                    'variant': {
                      'ID': line.variant.id,
                      'Model': line.variant.label,
                      'Stock': line.variant.stock,
                      'PriceCents': line.variant.priceCents
                    },
                    'quantity': line.quantity,
                  })
              .toList()));
    } catch (_) {/* Checkout always validates the actual stock server-side. */}
  }

  void addToCart(Product product, ProductVariant variant) {
    final index = cart.indexWhere((line) => line.variant.id == variant.id);
    if (variant.stock <= 0 ||
        (index >= 0 && cart[index].quantity >= variant.stock)) {
      return;
    }
    setState(() {
      if (index >= 0) {
        cart[index].quantity += 1;
      } else {
        cart.add(CartLine(product: product, variant: variant));
      }
    });
    saveCart();
  }

  void updateQuery(String value) {
    setState(() => query = value);
    searchDebounce?.cancel();
    searchDebounce = Timer(const Duration(milliseconds: 450), loadCatalog);
  }

  @override
  Widget build(BuildContext context) {
    final filtered = catalog
        .where((product) => '${product.name} ${product.brand}'
            .toLowerCase()
            .contains(query.toLowerCase()))
        .toList();
    return Scaffold(
      appBar: AppBar(
        title: const Text('Loja do Conde'),
        actions: [
          IconButton(
            tooltip: 'Carrinho',
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => CartPage(
                  cart: cart,
                  total: cartTotal,
                  onChanged: () {
                    setState(() {});
                    saveCart();
                  }),
            )),
            icon: Badge(
                label: Text('${cart.length}'),
                child: const Icon(Icons.shopping_bag_outlined)),
          ),
          IconButton(
              tooltip: 'Meus pedidos',
              onPressed: () => Navigator.of(context)
                  .push(MaterialPageRoute(builder: (_) => const OrdersPage())),
              icon: const Icon(Icons.receipt_long)),
          const SizedBox(width: 12),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Catalogo', style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: 12),
          TextField(
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search),
              hintText: 'Buscar roupas, perfumes e acessorios',
            ),
            onChanged: updateQuery,
            onSubmitted: (_) => loadCatalog(),
          ),
          const SizedBox(height: 16),
          if (loadingCatalog) ...[
            const LinearProgressIndicator(),
            const SizedBox(height: 12),
          ],
          if (catalogWarning != null) ...[
            MaterialBanner(
              content: Text(catalogWarning!),
              leading: const Icon(Icons.info_outline),
              actions: [
                TextButton(
                    onPressed: loadCatalog,
                    child: const Text('Tentar novamente')),
              ],
            ),
            const SizedBox(height: 12),
          ],
          if (filtered.isEmpty)
            EmptyCatalogState(query: query)
          else
            LayoutBuilder(builder: (context, constraints) {
              final columns = constraints.maxWidth > 900
                  ? 4
                  : constraints.maxWidth > 560
                      ? 2
                      : 1;
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: filtered.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: columns,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: columns == 1 ? 1.55 : .72,
                ),
                itemBuilder: (context, index) => ProductCard(
                  product: filtered[index],
                  onOpen: () => Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) =>
                        ProductPage(product: filtered[index], onAdd: addToCart),
                  )),
                ),
              );
            }),
        ],
      ),
    );
  }
}

class EmptyCatalogState extends StatelessWidget {
  const EmptyCatalogState({super.key, required this.query});

  final String query;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 48),
      child: Column(
        children: [
          Icon(
            Icons.search_off,
            size: 48,
            color: Theme.of(context).colorScheme.secondary,
          ),
          const SizedBox(height: 12),
          Text(
            query.trim().isEmpty
                ? 'Nenhum produto disponivel'
                : 'Nenhum produto encontrado',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 6),
          Text(
            query.trim().isEmpty
                ? 'Cadastre produtos no catalogo para exibir a vitrine.'
                : 'Tente buscar por outro nome, marca ou categoria.',
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

List<dynamic> _asList(dynamic value) => value is List ? value : const [];

Map<String, dynamic> _asMap(dynamic value) =>
    value is Map<String, dynamic> ? value : const {};

String _asString(dynamic value, {String fallback = ''}) {
  if (value == null) return fallback;
  final text = value.toString().trim();
  return text.isEmpty ? fallback : text;
}

int _asInt(dynamic value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '') ?? 0;
}

int? _asNullableInt(dynamic value) {
  if (value == null) return null;
  final parsed = _asInt(value);
  return parsed > 0 ? parsed : null;
}

String _imageFromApi(List<dynamic> images) {
  for (final item in images) {
    final image = _asMap(item);
    final url = _asString(image['URL'] ?? image['url']);
    if (url.startsWith('/api/v1/media/')) {
      const base = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://127.0.0.1:8080');
      return '${base.replaceFirst(RegExp(r'/$'), '')}$url';
    }
    if (url.isNotEmpty) return url;
  }
  return 'https://images.unsplash.com/photo-1441986300917-64674bd600d8';
}

class ProductCard extends StatelessWidget {
  const ProductCard({super.key, required this.product, required this.onOpen});

  final Product product;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: ProductImage(url: product.imageUrl)),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(product.brand,
                      style: Theme.of(context).textTheme.labelMedium),
                  Text(
                    product.name,
                    style: Theme.of(context).textTheme.titleMedium,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 8),
                  PriceDisplay(cents: product.effectivePrice),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ProductImage extends StatelessWidget {
  const ProductImage({super.key, required this.url});

  final String url;

  @override
  Widget build(BuildContext context) {
    return Image.network(
      url,
      width: double.infinity,
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) => Container(
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        alignment: Alignment.center,
        child: Icon(
          Icons.image_not_supported_outlined,
          color: Theme.of(context).colorScheme.onSurfaceVariant,
        ),
      ),
    );
  }
}

class ProductPage extends StatefulWidget {
  const ProductPage({
    super.key,
    required this.product,
    required this.onAdd,
  });

  final Product product;
  final void Function(Product product, ProductVariant variant) onAdd;

  @override
  State<ProductPage> createState() => _ProductPageState();
}

class _ProductPageState extends State<ProductPage> {
  late ProductVariant selected = widget.product.variants.isEmpty
      ? const ProductVariant(id: '', label: 'Indisponivel', stock: 0)
      : widget.product.variants.first;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.product.name)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AspectRatio(
            aspectRatio: 1.2,
            child: ProductImage(url: widget.product.imageUrl),
          ),
          const SizedBox(height: 16),
          Text(widget.product.brand,
              style: Theme.of(context).textTheme.labelLarge),
          Text(widget.product.name,
              style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: 8),
          PriceDisplay(cents: widget.product.effectivePrice),
          const SizedBox(height: 16),
          Text(widget.product.description),
          const SizedBox(height: 20),
          Wrap(
            spacing: 8,
            children: widget.product.variants
                .map((variant) => ChoiceChip(
                      label: Text('${variant.label} (${variant.stock})'),
                      selected: selected.id == variant.id,
                      onSelected: (_) => setState(() => selected = variant),
                    ))
                .toList(),
          ),
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: selected.stock > 0
                ? () => widget.onAdd(widget.product, selected)
                : null,
            icon: const Icon(Icons.add_shopping_cart),
            label: const Text('Adicionar ao carrinho'),
          ),
        ],
      ),
    );
  }
}

class CartPage extends StatefulWidget {
  const CartPage(
      {super.key,
      required this.cart,
      required this.total,
      required this.onChanged});
  final List<CartLine> cart;
  final int total;
  final VoidCallback onChanged;
  @override
  State<CartPage> createState() => _CartPageState();
}

class _CartPageState extends State<CartPage> {
  void changed() {
    setState(() {});
    widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final total = widget.cart.fold<int>(0, (sum, line) => sum + line.total);
    return Scaffold(
        appBar: AppBar(title: const Text('Carrinho')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          if (widget.cart.isEmpty) const Text('Seu carrinho esta vazio'),
          for (final line in widget.cart)
            ListTile(
                title: Text(line.product.name),
                subtitle: Text(line.variant.label),
                trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                  IconButton(
                      tooltip: 'Diminuir quantidade',
                      onPressed: () {
                        if (line.quantity > 1) {
                          line.quantity--;
                        } else {
                          widget.cart.remove(line);
                        }
                        changed();
                      },
                      icon: const Icon(Icons.remove_circle_outline)),
                  Text('${line.quantity}'),
                  IconButton(
                      tooltip: 'Aumentar quantidade',
                      onPressed: line.quantity >= line.variant.stock
                          ? null
                          : () {
                              line.quantity++;
                              changed();
                            },
                      icon: const Icon(Icons.add_circle_outline)),
                ])),
          PriceDisplay(cents: total),
          FilledButton(
              onPressed: widget.cart.isEmpty
                  ? null
                  : () => Navigator.of(context).push(MaterialPageRoute(
                      builder: (_) => CheckoutPage(
                          total: total,
                          cart: widget.cart,
                          onCreated: () {
                            widget.cart.clear();
                            changed();
                          }))),
              child: const Text('Finalizar compra')),
        ]));
  }
}

class CheckoutPage extends StatefulWidget {
  const CheckoutPage(
      {super.key,
      required this.total,
      required this.cart,
      this.apiClient,
      this.onCreated});
  final int total;
  final List<CartLine> cart;
  final CatalogApiClient? apiClient;
  final VoidCallback? onCreated;
  @override
  State<CheckoutPage> createState() => _CheckoutPageState();
}

class _CheckoutPageState extends State<CheckoutPage> {
  final formKey = GlobalKey<FormState>();
  final name = TextEditingController();
  final email = TextEditingController();
  final phone = TextEditingController();
  late final api = widget.apiClient ?? CatalogApiClient();
  late final idempotencyKey = List.generate(24,
          (_) => Random.secure().nextInt(256).toRadixString(16).padLeft(2, '0'))
      .join();
  bool busy = false;
  String? error;
  Map<String, dynamic>? receipt;

  @override
  void dispose() {
    name.dispose();
    email.dispose();
    phone.dispose();
    super.dispose();
  }

  Future<void> createOrder() async {
    if (busy || widget.cart.isEmpty || !formKey.currentState!.validate()) {
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final result =
          _asMap(await api.request('/orders', method: 'POST', headers: {
        'Idempotency-Key': idempotencyKey
      }, body: {
        'CustomerName': name.text.trim(),
        'CustomerEmail': email.text.trim(),
        'CustomerPhone': phone.text.trim(),
        'Address': 'Retirada na loja',
        'Items': widget.cart
            .map((line) => {
                  'ProductID': line.product.id,
                  'VariantID': line.variant.id,
                  'Quantity': line.quantity
                })
            .toList(),
      }));
      if (!mounted) return;
      setState(() => receipt = result);
      widget.onCreated?.call();
      try {
        final prefs = await SharedPreferences.getInstance();
        final saved =
            _asList(jsonDecode(prefs.getString('conde_orders') ?? '[]'));
        await prefs.setString('conde_orders', jsonEncode([result, ...saved]));
      } catch (_) {
        if (mounted) {
          setState(() => error =
              'Pedido registrado. Guarde seu codigo de acompanhamento.');
        }
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> pay() async {
    if (receipt == null || busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final payment = _asMap(await api.request('/payments',
          method: 'POST',
          token: receipt!['access_token'] as String,
          body: {
            'order_id': _asMap(receipt!['order'])['ID'],
            'method': 'PIX'
          }));
      final url = _asString(payment['CheckoutURL']);
      if (url.isEmpty) {
        throw const CatalogApiException(
            'Pagamento online ainda nao disponivel.');
      }
      final uri = Uri.parse(url);
      if (uri.scheme != 'https' ||
          !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        throw const CatalogApiException('Nao foi possivel abrir o pagamento.');
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = _asMap(receipt?['order']);
    return Scaffold(
        appBar: AppBar(title: const Text('Checkout')),
        body: Form(
            key: formKey,
            child: ListView(padding: const EdgeInsets.all(16), children: [
              if (error != null)
                Text(error!,
                    style:
                        TextStyle(color: Theme.of(context).colorScheme.error)),
              if (receipt != null) ...[
                const Text('Pedido registrado'),
                SelectableText(_asString(order['Number'])),
                PriceDisplay(cents: _asInt(order['TotalCents'])),
                const Text('Aguardando confirmacao de pagamento.'),
                FilledButton(
                    onPressed: busy ? null : pay,
                    child: const Text('Iniciar pagamento')),
                TextButton(
                    onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const OrdersPage())),
                    child: const Text('Acompanhar pedidos')),
              ] else ...[
                TextFormField(
                    controller: name,
                    decoration:
                        const InputDecoration(labelText: 'Nome completo'),
                    validator: (v) =>
                        (v ?? '').trim().isEmpty ? 'Informe seu nome' : null),
                TextFormField(
                    controller: email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'E-mail'),
                    validator: (v) =>
                        RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(v ?? '')
                            ? null
                            : 'Informe um e-mail valido'),
                TextFormField(
                    controller: phone,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'Telefone'),
                    validator: (v) => (v ?? '').trim().isEmpty
                        ? 'Informe seu telefone'
                        : null),
                const SizedBox(height: 16),
                const Text(
                    'Retirada na loja, sem custo. Entrega sera habilitada apos configuracao.'),
                PriceDisplay(cents: widget.total),
                const Text('Precos e estoque serao confirmados pelo servidor.'),
                FilledButton(
                    onPressed: busy || widget.cart.isEmpty ? null : createOrder,
                    child: Text(busy ? 'Registrando...' : 'Criar pedido')),
              ],
            ])));
  }
}

class OrdersPage extends StatefulWidget {
  const OrdersPage({super.key});
  @override
  State<OrdersPage> createState() => _OrdersPageState();
}

class _OrdersPageState extends State<OrdersPage> {
  List<Map<String, dynamic>> orders = [];
  bool busy = true;
  String? error;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    if (mounted) {
      setState(() {
        busy = true;
        error = null;
      });
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved =
          _asList(jsonDecode(prefs.getString('conde_orders') ?? '[]'));
      final result = <Map<String, dynamic>>[];
      for (final value in saved) {
        final receipt = _asMap(value);
        try {
          result.add(_asMap(await CatalogApiClient().request(
              '/orders/${_asMap(receipt['order'])['ID']}',
              token: _asString(receipt['access_token']))));
        } catch (_) {
          result.add(_asMap(receipt['order']));
          error = 'Alguns dados podem estar desatualizados.';
        }
      }
      if (mounted) setState(() => orders = result);
    } catch (_) {
      error = 'Nao foi possivel recuperar seus pedidos.';
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: const Text('Meus pedidos')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        const Text(
            'Links salvos neste dispositivo. Status consultado na loja.'),
        if (error != null) Text(error!),
        if (busy) const LinearProgressIndicator(),
        TextButton(
            onPressed: busy ? null : load, child: const Text('Atualizar')),
        if (!busy && orders.isEmpty) const Text('Nenhum pedido encontrado.'),
        for (final order in orders)
          ListTile(
              title: Text(_asString(order['Number'])),
              subtitle: Text(_asString(order['Status'])),
              trailing: PriceDisplay(cents: _asInt(order['TotalCents']))),
      ]));
}

class PriceDisplay extends StatelessWidget {
  const PriceDisplay({super.key, required this.cents});

  final int cents;

  @override
  Widget build(BuildContext context) {
    final reais = cents / 100;
    return Text(
      'R\$ ${reais.toStringAsFixed(2).replaceAll('.', ',')}',
      style: Theme.of(context)
          .textTheme
          .titleMedium
          ?.copyWith(fontWeight: FontWeight.w700),
    );
  }
}
