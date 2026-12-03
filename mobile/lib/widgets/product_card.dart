// lib/widgets/product_card.dart
import 'package:material_ui/material_ui.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../providers/cart_provider.dart';
import '../providers/wishlist_provider.dart';
import '../screens/login_screen.dart';
import '../screens/product_detail_screen.dart';
import 'liquid_glass.dart';

class ProductCard extends StatelessWidget {
  final Map<String, dynamic> product;
  final String? categoryOverride;

  const ProductCard({
    super.key,
    required this.product,
    this.categoryOverride,
  });

  void _quickAddToCart(BuildContext context) {
    final List variants = (product['variants'] is List) ? product['variants'] : [];
    final Map<String, dynamic>? firstVariant =
        variants.isNotEmpty && variants[0] is Map<String, dynamic>
            ? variants[0] as Map<String, dynamic>
            : null;

    final double price = firstVariant != null
        ? (firstVariant['price'] as num?)?.toDouble() ?? 0
        : (product['price'] as num?)?.toDouble() ?? 0;

    final double? rawDiscount = firstVariant != null
        ? (firstVariant['discountPrice'] as num?)?.toDouble()
        : (product['discountPrice'] as num?)?.toDouble();

    final double? discountPrice =
        rawDiscount != null && rawDiscount > 0 && rawDiscount < price
            ? rawDiscount
            : null;

    final List images = (product['images'] is List) ? product['images'] : [];
    final List<String> variantDetails = [];
    if (firstVariant?['size'] != null && firstVariant!['size'].toString().isNotEmpty) {
      variantDetails.add(firstVariant['size'].toString());
    }
    if (firstVariant?['color'] != null && firstVariant!['color'].toString().isNotEmpty) {
      variantDetails.add(firstVariant['color'].toString());
    }

    final String cartItemName = variantDetails.isNotEmpty
        ? "${product['name']} (${variantDetails.join(' / ')})"
        : (product['name'] ?? '').toString();

    final String cartId = firstVariant != null
        ? "${product['_id']}-${firstVariant['size'] ?? ''}-${firstVariant['color'] ?? ''}"
        : (product['_id'] ?? '').toString();

    Provider.of<CartProvider>(context, listen: false).addToCart(
      CartItem(
        id: cartId,
        name: cartItemName,
        price: price,
        discountPrice: discountPrice,
        image: images.isNotEmpty ? images[0].toString() : '',
      ),
      quantity: 1,
    );

    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$cartItemName added to cart'),
        backgroundColor: Colors.black,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        duration: const Duration(milliseconds: 1400),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final num regularPrice = (product['price'] as num?) ?? 0;
    final bool hasDiscount = product['discountPrice'] is num &&
        (product['discountPrice'] as num) > 0 &&
        (product['discountPrice'] as num) < regularPrice;
    final num displayPrice =
        hasDiscount ? (product['discountPrice'] as num) : regularPrice;
    final int discountPercent = hasDiscount && regularPrice > 0
        ? (((regularPrice - displayPrice) / regularPrice) * 100).round()
        : 0;

    final List images = (product['images'] is List) ? product['images'] : [];
    final String categoryName = categoryOverride ??
        (product['category'] is Map
            ? (product['category']['name'] ?? '').toString()
            : '');

    final List<String> sizes = [];
    if (product['variants'] is List) {
      for (final v in product['variants']) {
        if (v is Map) {
          final s = (v['size'] ?? '').toString().trim();
          if (s.isNotEmpty && !sizes.contains(s)) {
            sizes.add(s);
          }
        }
      }
    }

    return GlassTapScale(
      onTap: () {
        Navigator.push(
          context,
          glassRoute(ProductDetailScreen(product: product)),
        );
      },
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border.all(color: Colors.black.withValues(alpha: 0.07)),
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 16,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Product Image + Monochrome Glass Badges
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    color: const Color(0xFFF6F6F7),
                    child: images.isNotEmpty
                        ? CachedNetworkImage(
                            imageUrl: images[0],
                            width: double.infinity,
                            fit: BoxFit.cover,
                            placeholder: (context, url) =>
                                Container(color: const Color(0xFFF3F3F5)),
                          )
                        : Container(color: const Color(0xFFF3F3F5)),
                  ),
                  if (discountPercent > 0)
                    Positioned(
                      top: 8,
                      left: 8,
                      child: GlassSurface(
                        dark: true,
                        blur: 10,
                        borderRadius: 20,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 3),
                        child: Text(
                          '-$discountPercent% OFF',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 9,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.4,
                          ),
                        ),
                      ),
                    ),
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Consumer<WishlistProvider>(
                      builder: (context, wishlist, _) {
                        final String prodId = (product['_id'] ?? '').toString();
                        final bool isSaved = wishlist.isInWishlist(prodId);
                        return GestureDetector(
                          onTap: () {
                            final auth = Provider.of<AuthProvider>(context,
                                listen: false);
                            if (!auth.isLoggedIn) {
                              Navigator.push(
                                context,
                                glassRoute(const LoginScreen()),
                              );
                              return;
                            }
                            wishlist.toggleWishlist(product);
                          },
                          child: GlassSurface(
                            blur: 12,
                            borderRadius: 20,
                            opacity: 0.85,
                            padding: const EdgeInsets.all(6),
                            child: Icon(
                              isSaved ? Icons.favorite : Icons.favorite_border,
                              size: 14,
                              color: Colors.black,
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),

            // Product Info
            Padding(
              padding: const EdgeInsets.fromLTRB(11, 10, 11, 11),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    categoryName.isNotEmpty
                        ? categoryName.toUpperCase()
                        : 'LUMOS',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 9,
                      color: Colors.grey[500],
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.7,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    product['name'] ?? '',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: Colors.black,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'LKR ${displayPrice.toStringAsFixed(0)}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w900,
                                color: Colors.black,
                              ),
                            ),
                            if (hasDiscount)
                              Text(
                                'LKR ${regularPrice.toStringAsFixed(0)}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 10,
                                  color: Colors.grey[400],
                                  decoration: TextDecoration.lineThrough,
                                ),
                              ),
                          ],
                        ),
                      ),
                      GestureDetector(
                        onTap: () => _quickAddToCart(context),
                        child: Container(
                          width: 28,
                          height: 28,
                          decoration: const BoxDecoration(
                            color: Colors.black,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.add_shopping_cart_rounded,
                            size: 13,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (sizes.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 4,
                      runSpacing: 4,
                      children: [
                        ...sizes.take(3).map(
                              (s) => Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 5, vertical: 2),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF5F5F7),
                                  borderRadius: BorderRadius.circular(5),
                                  border: Border.all(
                                      color: Colors.black.withValues(alpha: 0.06)),
                                ),
                                child: Text(
                                  s,
                                  style: TextStyle(
                                    fontSize: 8.5,
                                    color: Colors.grey[700],
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ),
                        if (sizes.length > 3)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 5, vertical: 2),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF5F5F7),
                              borderRadius: BorderRadius.circular(5),
                            ),
                            child: Text(
                              '+${sizes.length - 3}',
                              style: TextStyle(
                                fontSize: 8.5,
                                color: Colors.grey[700],
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
