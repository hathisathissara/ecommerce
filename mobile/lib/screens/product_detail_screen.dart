// lib/screens/product_detail_screen.dart
import 'package:material_ui/material_ui.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../providers/cart_provider.dart';
import '../providers/wishlist_provider.dart';
import 'checkout_screen.dart';
import 'login_screen.dart';

class ProductDetailScreen extends StatefulWidget {
  final Map<String, dynamic> product;

  const ProductDetailScreen({super.key, required this.product});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  int _quantity = 1;
  int _activeImageIndex = 0;
  int _activeTab = 0; // 0: Description, 1: Specifications, 2: Shipping

  late List<dynamic> _variants;
  late List<String> _availableSizes;
  late List<String> _availableColors;

  String _selectedSize = '';
  String _selectedColor = '';

  @override
  void initState() {
    super.initState();
    _variants = widget.product['variants'] ?? [];

    _availableSizes = _variants
        .map((v) => v['size']?.toString() ?? '')
        .where((s) => s.isNotEmpty)
        .toSet()
        .toList();

    _availableColors = _variants
        .map((v) => v['color']?.toString() ?? '')
        .where((c) => c.isNotEmpty)
        .toSet()
        .toList();

    if (_availableSizes.isNotEmpty) _selectedSize = _availableSizes[0];
    if (_availableColors.isNotEmpty) _selectedColor = _availableColors[0];
  }

  Map<String, dynamic>? get _selectedVariant {
    if (_variants.isEmpty) return null;
    for (final v in _variants) {
      final sizeMatch = _selectedSize.isEmpty || v['size'] == _selectedSize;
      final colorMatch = _selectedColor.isEmpty || v['color'] == _selectedColor;
      if (sizeMatch && colorMatch) return v;
    }
    return _variants[0];
  }

  void _addSelectedToCart(
    Map<String, dynamic> prod,
    Map<String, dynamic>? activeVariant,
    double currentPrice,
    double? currentDiscountPrice,
    List images,
  ) {
    final List<String> variantDetails = [];
    if (activeVariant?['size'] != null && activeVariant!['size'].toString().isNotEmpty) {
      variantDetails.add(activeVariant['size'].toString());
    }
    if (activeVariant?['color'] != null && activeVariant!['color'].toString().isNotEmpty) {
      variantDetails.add(activeVariant['color'].toString());
    }

    final String cartItemName = variantDetails.isNotEmpty
        ? "${prod['name']} (${variantDetails.join(' / ')})"
        : prod['name'];

    final String cartId = activeVariant != null
        ? "${prod['_id']}-${activeVariant['size'] ?? ''}-${activeVariant['color'] ?? ''}"
        : prod['_id'];

    Provider.of<CartProvider>(context, listen: false).addToCart(
      CartItem(
        id: cartId,
        name: cartItemName,
        price: currentPrice,
        discountPrice: currentDiscountPrice,
        image: images.isNotEmpty ? images[0] : '',
      ),
      quantity: _quantity,
    );
  }

  @override
  Widget build(BuildContext context) {
    final prod = widget.product;
    final List images = (prod['images'] is List) ? prod['images'] : [];
    final activeVariant = _selectedVariant;

    final double currentPrice = activeVariant != null
        ? (activeVariant['price'] as num?)?.toDouble() ?? 0
        : (prod['price'] as num?)?.toDouble() ?? 0;

    final double? rawDiscount = activeVariant != null
        ? (activeVariant['discountPrice'] != null
            ? (activeVariant['discountPrice'] as num).toDouble()
            : null)
        : (prod['discountPrice'] != null ? (prod['discountPrice'] as num).toDouble() : null);

    final bool hasDiscount =
        rawDiscount != null && rawDiscount > 0 && rawDiscount < currentPrice;
    final double? currentDiscountPrice = hasDiscount ? rawDiscount : null;
    final int discountPercent = hasDiscount && currentPrice > 0
        ? (((currentPrice - rawDiscount) / currentPrice) * 100).round()
        : 0;

    final int currentStock = activeVariant != null
        ? (activeVariant['stock'] as num?)?.toInt() ?? 1
        : (prod['stock'] as num?)?.toInt() ?? 1;

    final String brandOrCategory =
        (prod['brand'] is Map ? prod['brand']['name']?.toString().toUpperCase() : null) ??
            (prod['category'] is Map
                ? prod['category']['name']?.toString().toUpperCase()
                : null) ??
            'THE LUMOS STORE';

    final String sku =
        (activeVariant?['sku'] ?? prod['sku'] ?? '').toString().trim();
    final String shortDesc = (prod['shortDescription'] ?? '').toString().trim();

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        title: Text(
          prod['name'] ?? '',
          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
        ),
        actions: [
          Consumer<WishlistProvider>(
            builder: (context, wishlist, _) {
              final prodId = (prod['_id'] ?? '').toString();
              final isSaved = wishlist.isInWishlist(prodId);
              return IconButton(
                icon: Icon(
                  isSaved ? Icons.favorite : Icons.favorite_border,
                  color: isSaved ? Colors.red : Colors.black,
                ),
                onPressed: () {
                  final auth = Provider.of<AuthProvider>(context, listen: false);
                  if (!auth.isLoggedIn) {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LoginScreen()),
                    );
                    return;
                  }
                  wishlist.toggleWishlist(prod);
                },
              );
            },
          ),
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 1. Rounded Image Gallery Slider
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  height: 340,
                  color: Colors.grey[50],
                  child: Stack(
                    children: [
                      if (images.isNotEmpty)
                        PageView.builder(
                          itemCount: images.length,
                          onPageChanged: (index) =>
                              setState(() => _activeImageIndex = index),
                          itemBuilder: (context, index) {
                            return CachedNetworkImage(
                              imageUrl: images[index],
                              fit: BoxFit.cover,
                              width: double.infinity,
                              placeholder: (context, url) =>
                                  Container(color: Colors.grey[100]),
                            );
                          },
                        )
                      else
                        Container(color: Colors.grey[100]),
                      if (discountPercent > 0)
                        Positioned(
                          top: 14,
                          left: 14,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: Colors.red.shade600,
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              '-$discountPercent% OFF',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ),
                        ),
                      if (images.length > 1)
                        Positioned(
                          bottom: 12,
                          left: 0,
                          right: 0,
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: List.generate(
                              images.length,
                              (index) => Container(
                                margin: const EdgeInsets.symmetric(horizontal: 3),
                                width: _activeImageIndex == index ? 18 : 6,
                                height: 6,
                                decoration: BoxDecoration(
                                  color: _activeImageIndex == index
                                      ? Colors.black
                                      : Colors.black26,
                                  borderRadius: BorderRadius.circular(4),
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),

            // 2. Product Details Content
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    brandOrCategory,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      color: Colors.grey[500],
                      letterSpacing: 1.2,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    prod['name'] ?? '',
                    style: const TextStyle(
                      fontSize: 23,
                      fontWeight: FontWeight.w900,
                      height: 1.2,
                    ),
                  ),
                  if (sku.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.grey[100],
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: Colors.grey.shade200),
                      ),
                      child: Text(
                        'SKU: $sku',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: Colors.grey[700],
                          letterSpacing: 0.5,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),

                  // Price Row + Discount Pill
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Text(
                        'LKR ${(currentDiscountPrice ?? currentPrice).toStringAsFixed(0)}',
                        style: const TextStyle(
                          fontSize: 25,
                          fontWeight: FontWeight.w900,
                          color: Colors.black,
                        ),
                      ),
                      if (hasDiscount) ...[
                        const SizedBox(width: 10),
                        Text(
                          'LKR ${currentPrice.toStringAsFixed(0)}',
                          style: TextStyle(
                            fontSize: 15,
                            color: Colors.grey[400],
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: Colors.red.shade600,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            '-$discountPercent%',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 12),

                  // Stock Status Indicator
                  Text(
                    currentStock > 0
                        ? '✓ In Stock (Islandwide Delivery)'
                        : '✕ Out of Stock',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.bold,
                      color: currentStock > 0 ? Colors.green[700] : Colors.red,
                    ),
                  ),
                  if (currentStock > 0 && currentStock <= 5) ...[
                    const SizedBox(height: 4),
                    Text(
                      '🔥 Only $currentStock items left in stock!',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.bold,
                        color: Colors.orange[800],
                      ),
                    ),
                  ],

                  if (shortDesc.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Text(
                      shortDesc,
                      style: TextStyle(
                        fontSize: 13.5,
                        color: Colors.grey[600],
                        height: 1.5,
                      ),
                    ),
                  ],

                  // 3. Variant Selectors (Color & Size)
                  if (_availableColors.isNotEmpty) ...[
                    const SizedBox(height: 20),
                    Text(
                      'COLOR OPTION',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: Colors.grey[500],
                        letterSpacing: 0.8,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: _availableColors.map((color) {
                        final isSelected = _selectedColor == color;
                        return ChoiceChip(
                          label: Text(color),
                          selected: isSelected,
                          selectedColor: Colors.black,
                          backgroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                            side: BorderSide(
                              color: isSelected
                                  ? Colors.black
                                  : Colors.grey.shade300,
                            ),
                          ),
                          labelStyle: TextStyle(
                            color: isSelected ? Colors.white : Colors.black,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                          ),
                          onSelected: (_) =>
                              setState(() => _selectedColor = color),
                        );
                      }).toList(),
                    ),
                  ],

                  if (_availableSizes.isNotEmpty) ...[
                    const SizedBox(height: 16),
                    Text(
                      'SIZE OPTION',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: Colors.grey[500],
                        letterSpacing: 0.8,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: _availableSizes.map((size) {
                        final isSelected = _selectedSize == size;
                        return ChoiceChip(
                          label: Text(size),
                          selected: isSelected,
                          selectedColor: Colors.black,
                          backgroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                            side: BorderSide(
                              color: isSelected
                                  ? Colors.black
                                  : Colors.grey.shade300,
                            ),
                          ),
                          labelStyle: TextStyle(
                            color: isSelected ? Colors.white : Colors.black,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                          ),
                          onSelected: (_) =>
                              setState(() => _selectedSize = size),
                        );
                      }).toList(),
                    ),
                  ],

                  const SizedBox(height: 24),

                  // 4. Trust Badges Strip
                  Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 14),
                    decoration: BoxDecoration(
                      color: Colors.grey[50],
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Colors.grey.shade200),
                    ),
                    child: Row(
                      children: [
                        _buildTrustItem(
                            Icons.local_shipping_outlined, 'Island-wide\nDelivery'),
                        _buildTrustItem(
                            Icons.verified_user_outlined, 'Secure Bank\nPayments'),
                        _buildTrustItem(
                            Icons.assignment_return_outlined, 'Easy 7-Day\nReturns'),
                      ],
                    ),
                  ),

                  const SizedBox(height: 24),

                  // 5. Web-style Tabs (Description | Specifications | Shipping)
                  Container(
                    decoration: BoxDecoration(
                      border: Border(
                          bottom: BorderSide(color: Colors.grey.shade200)),
                    ),
                    child: Row(
                      children: [
                        _buildTabButton(0, 'Description'),
                        _buildTabButton(1, 'Specifications'),
                        _buildTabButton(2, 'Shipping'),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  _buildTabContent(prod, brandOrCategory, sku, currentStock),

                  const SizedBox(height: 40),
                ],
              ),
            ),
          ],
        ),
      ),

      // 6. Sticky Bottom Bar: Quantity + Add to Cart + Buy Now
      bottomNavigationBar: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: Colors.grey.shade200)),
        ),
        child: SafeArea(
          child: Row(
            children: [
              // Quantity Stepper
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: Colors.grey.shade300),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      constraints: const BoxConstraints(minWidth: 34, minHeight: 40),
                      padding: EdgeInsets.zero,
                      icon: const Icon(Icons.remove, size: 16),
                      onPressed: currentStock > 0 && _quantity > 1
                          ? () => setState(() => _quantity--)
                          : null,
                    ),
                    Text(
                      '$_quantity',
                      style: const TextStyle(
                          fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                    IconButton(
                      constraints: const BoxConstraints(minWidth: 34, minHeight: 40),
                      padding: EdgeInsets.zero,
                      icon: const Icon(Icons.add, size: 16),
                      onPressed: currentStock > 0 && _quantity < currentStock
                          ? () => setState(() => _quantity++)
                          : null,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),

              // Add to Cart (Outlined)
              Expanded(
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.black,
                    side: const BorderSide(color: Colors.black, width: 1.4),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: currentStock <= 0
                      ? null
                      : () {
                          _addSelectedToCart(
                            prod,
                            activeVariant,
                            currentPrice,
                            currentDiscountPrice,
                            images,
                          );
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                  '$_quantity x ${prod['name']} added to cart!'),
                              backgroundColor: Colors.black,
                              duration: const Duration(seconds: 2),
                            ),
                          );
                        },
                  child: Text(
                    currentStock > 0 ? 'ADD TO CART' : 'OUT OF STOCK',
                    style: const TextStyle(
                        fontWeight: FontWeight.bold, fontSize: 11.5),
                  ),
                ),
              ),
              const SizedBox(width: 8),

              // Buy Now (Solid Black -> Checkout)
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.black,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: currentStock <= 0
                      ? null
                      : () {
                          _addSelectedToCart(
                            prod,
                            activeVariant,
                            currentPrice,
                            currentDiscountPrice,
                            images,
                          );
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                                builder: (context) => const CheckoutScreen()),
                          );
                        },
                  child: const Text(
                    'BUY NOW →',
                    style:
                        TextStyle(fontWeight: FontWeight.bold, fontSize: 11.5),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTrustItem(IconData icon, String label) {
    return Expanded(
      child: Column(
        children: [
          Icon(icon, size: 20, color: Colors.black87),
          const SizedBox(height: 6),
          Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.bold,
              color: Colors.grey[700],
              height: 1.3,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTabButton(int index, String title) {
    final isActive = _activeTab == index;
    return GestureDetector(
      onTap: () => setState(() => _activeTab = index),
      child: Container(
        padding: const EdgeInsets.only(right: 20, bottom: 10),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: isActive ? Colors.black : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Text(
          title,
          style: TextStyle(
            fontSize: 13,
            fontWeight: isActive ? FontWeight.w900 : FontWeight.w600,
            color: isActive ? Colors.black : Colors.grey[500],
          ),
        ),
      ),
    );
  }

  Widget _buildTabContent(
    Map<String, dynamic> prod,
    String brandOrCategory,
    String sku,
    int currentStock,
  ) {
    if (_activeTab == 0) {
      return Text(
        (prod['description'] ?? 'No description available.').toString(),
        style: TextStyle(fontSize: 13.5, color: Colors.grey[700], height: 1.65),
      );
    }

    if (_activeTab == 1) {
      final String categoryName =
          (prod['category'] is Map ? prod['category']['name'] : '')?.toString() ?? '';
      final String subCategory = (prod['subCategory'] ?? '').toString();
      return Column(
        children: [
          if (brandOrCategory.isNotEmpty)
            _buildSpecRow('Brand / Line', brandOrCategory),
          if (categoryName.isNotEmpty) _buildSpecRow('Category', categoryName),
          if (subCategory.isNotEmpty)
            _buildSpecRow('Sub Category', subCategory),
          if (sku.isNotEmpty) _buildSpecRow('SKU', sku),
          _buildSpecRow(
              'Availability', currentStock > 0 ? 'In Stock ($currentStock)' : 'Out of Stock'),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '• Islandwide courier delivery within 2–4 working days.',
          style: TextStyle(fontSize: 13, color: Colors.grey[700], height: 1.6),
        ),
        const SizedBox(height: 6),
        Text(
          '• Cash on Delivery (COD) and Secure Bank Transfer supported.',
          style: TextStyle(fontSize: 13, color: Colors.grey[700], height: 1.6),
        ),
        const SizedBox(height: 6),
        Text(
          '• Easy 7-day returns for unused items in original packaging.',
          style: TextStyle(fontSize: 13, color: Colors.grey[700], height: 1.6),
        ),
      ],
    );
  }

  Widget _buildSpecRow(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: Colors.grey.shade100)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 12.5,
              color: Colors.grey[500],
              fontWeight: FontWeight.w600,
            ),
          ),
          Text(
            value,
            style: const TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.bold,
              color: Colors.black,
            ),
          ),
        ],
      ),
    );
  }
}
