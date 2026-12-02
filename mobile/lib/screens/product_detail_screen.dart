// lib/screens/product_detail_screen.dart
import 'package:material_ui/material_ui.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import '../providers/cart_provider.dart';

class ProductDetailScreen extends StatefulWidget {
  final Map<String, dynamic> product;

  const ProductDetailScreen({super.key, required this.product});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  int _quantity = 1;
  int _activeImageIndex = 0;

  late List<dynamic> _variants;
  late List<String> _availableSizes;
  late List<String> _availableColors;

  String _selectedSize = "";
  String _selectedColor = "";

  @override
  void initState() {
    super.initState();
    _variants = widget.product['variants'] ?? [];

    // Extract unique available sizes and colors
    _availableSizes = _variants
        .map((v) => v['size']?.toString() ?? "")
        .where((s) => s.isNotEmpty)
        .toSet()
        .toList();

    _availableColors = _variants
        .map((v) => v['color']?.toString() ?? "")
        .where((c) => c.isNotEmpty)
        .toSet()
        .toList();

    if (_availableSizes.isNotEmpty) _selectedSize = _availableSizes[0];
    if (_availableColors.isNotEmpty) _selectedColor = _availableColors[0];
  }

  // Find matching variant based on selected size and color
  Map<String, dynamic>? get _selectedVariant {
    if (_variants.isEmpty) return null;
    for (var v in _variants) {
      final sizeMatch = _selectedSize.isEmpty || v['size'] == _selectedSize;
      final colorMatch = _selectedColor.isEmpty || v['color'] == _selectedColor;
      if (sizeMatch && colorMatch) return v;
    }
    return _variants[0];
  }

  @override
  Widget build(BuildContext context) {
    final prod = widget.product;
    final List images = prod['images'] ?? [];
    final activeVariant = _selectedVariant;

    // Determine dynamic price and stock
    final double currentPrice = activeVariant != null
        ? (activeVariant['price'] as num?)?.toDouble() ?? 0
        : (prod['price'] as num?)?.toDouble() ?? 0;

    final double? currentDiscountPrice = activeVariant != null
        ? (activeVariant['discountPrice'] != null ? (activeVariant['discountPrice'] as num).toDouble() : null)
        : (prod['discountPrice'] != null ? (prod['discountPrice'] as num).toDouble() : null);

    final int currentStock = activeVariant != null
        ? (activeVariant['stock'] as num?)?.toInt() ?? 1
        : (prod['stock'] as num?)?.toInt() ?? 1;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          prod['name'],
          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
        ),
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 1. Image Gallery Slider
            SizedBox(
              height: 360,
              child: Stack(
                children: [
                  PageView.builder(
                    itemCount: images.length,
                    onPageChanged: (index) {
                      setState(() {
                        _activeImageIndex = index;
                      });
                    },
                    itemBuilder: (context, index) {
                      return CachedNetworkImage(
                        imageUrl: images[index],
                        fit: BoxFit.cover,
                        width: double.infinity,
                      );
                    },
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
                            width: _activeImageIndex == index ? 16 : 6,
                            height: 6,
                            decoration: BoxDecoration(
                              color: _activeImageIndex == index ? Colors.black : Colors.black26,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),

            // 2. Product Details Content
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    (prod['category'] is Map ? prod['category']['name']?.toString().toUpperCase() : null) ?? 'THE LUMOS STORE',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey[500], letterSpacing: 1.2),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    prod['name'],
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, height: 1.2),
                  ),
                  const SizedBox(height: 12),

                  // Price Row
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    children: [
                      Text(
                        'LKR ${(currentDiscountPrice ?? currentPrice).toStringAsFixed(0)}',
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900),
                      ),
                      if (currentDiscountPrice != null) ...[
                        const SizedBox(width: 10),
                        Text(
                          'LKR ${currentPrice.toStringAsFixed(0)}',
                          style: const TextStyle(
                            fontSize: 14,
                            color: Colors.grey,
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 10),

                  // Stock Status Indicator
                  Text(
                    currentStock > 0
                        ? (currentStock <= 5 ? '🔥 Only $currentStock left in stock!' : '✓ In Stock ($currentStock available)')
                        : '✕ Out of Stock',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                      color: currentStock > 0 ? (currentStock <= 5 ? Colors.orange[800] : Colors.green[700]) : Colors.red,
                    ),
                  ),

                  // 3. Variant Selectors (Color & Size)
                  if (_availableColors.isNotEmpty) ...[
                    const SizedBox(height: 20),
                    const Text('COLOR OPTION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: _availableColors.map((color) {
                        final isSelected = _selectedColor == color;
                        return ChoiceChip(
                          label: Text(color),
                          selected: isSelected,
                          selectedColor: Colors.black,
                          labelStyle: TextStyle(color: isSelected ? Colors.white : Colors.black, fontWeight: FontWeight.bold, fontSize: 12),
                          onSelected: (_) => setState(() => _selectedColor = color),
                        );
                      }).toList(),
                    ),
                  ],

                  if (_availableSizes.isNotEmpty) ...[
                    const SizedBox(height: 16),
                    const Text('SIZE / OPTION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: _availableSizes.map((size) {
                        final isSelected = _selectedSize == size;
                        return ChoiceChip(
                          label: Text(size),
                          selected: isSelected,
                          selectedColor: Colors.black,
                          labelStyle: TextStyle(color: isSelected ? Colors.white : Colors.black, fontWeight: FontWeight.bold, fontSize: 12),
                          onSelected: (_) => setState(() => _selectedSize = size),
                        );
                      }).toList(),
                    ),
                  ],

                  const SizedBox(height: 24),
                  const Text('DESCRIPTION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey)),
                  const SizedBox(height: 8),
                  Text(
                    prod['description'] ?? '',
                    style: TextStyle(fontSize: 13, color: Colors.grey[700], height: 1.6),
                  ),
                  const SizedBox(height: 80),
                ],
              ),
            ),
          ],
        ),
      ),

      // 4. Bottom Sticky Bar: Quantity Selector & Add to Cart Button
      bottomNavigationBar: Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: Colors.grey.shade200)),
        ),
        child: SafeArea(
          child: Row(
            children: [
              // Quantity Controls
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: Colors.grey.shade300),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    IconButton(
                      icon: const Icon(Icons.remove, size: 18),
                      onPressed: currentStock > 0 && _quantity > 1
                          ? () => setState(() => _quantity--)
                          : null,
                    ),
                    Text('$_quantity', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                    IconButton(
                      icon: const Icon(Icons.add, size: 18),
                      onPressed: currentStock > 0 && _quantity < currentStock
                          ? () => setState(() => _quantity++)
                          : null,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 14),

              // Add to Cart Button
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.black,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: currentStock <= 0
                      ? null
                      : () {
                          // Build unique Cart ID & Name including variant details
                          List<String> variantDetails = [];
                          if (activeVariant?['size'] != null) variantDetails.add(activeVariant!['size']);
                          if (activeVariant?['color'] != null) variantDetails.add(activeVariant!['color']);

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

                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('$_quantity x $cartItemName added to cart!'),
                              backgroundColor: Colors.black,
                              duration: const Duration(seconds: 2),
                            ),
                          );
                        },
                  child: Text(
                    currentStock > 0 ? 'ADD TO CART' : 'OUT OF STOCK',
                    style: const TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}