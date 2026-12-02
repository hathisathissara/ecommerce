// lib/main.dart
import 'providers/auth_provider.dart';
import 'screens/login_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:provider/provider.dart';
import 'services/api_service.dart';
import 'providers/cart_provider.dart';
import 'widgets/product_card.dart';
import 'screens/profile_screen.dart';
import 'screens/product_detail_screen.dart';
import 'screens/cart_screen.dart';
import 'screens/shop_screen.dart';
import 'screens/search_screen.dart';
import 'screens/track_order_screen.dart';

void main() {
  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => CartProvider()),
        ChangeNotifierProvider(create: (_) => AuthProvider()),
      ],
      child: const LumosStoreApp(),
    ),
  );
}

class LumosStoreApp extends StatelessWidget {
  const LumosStoreApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'The Lumos Store',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        scaffoldBackgroundColor: Colors.white,
        appBarTheme: const AppBarTheme(
          backgroundColor: Colors.white,
          foregroundColor: Colors.black,
          elevation: 0.5,
        ),
        useMaterial3: true,
      ),
      home: const MainNavigationScreen(),
    );
  }
}

class MainNavigationScreen extends StatefulWidget {
  const MainNavigationScreen({super.key});

  @override
  State<MainNavigationScreen> createState() => _MainNavigationScreenState();
}

class _MainNavigationScreenState extends State<MainNavigationScreen> {
  int _currentIndex = 0;
  String? _selectedShopCategory;
  String? _searchQuery;

  void _navigateToShopCategory(String categoryName) {
    setState(() {
      _selectedShopCategory = categoryName;
      _searchQuery = null;
      _currentIndex = 1; // Switch to Shop tab
    });
  }

  void _navigateToShopSearch(String query) {
    setState(() {
      _searchQuery = query;
      _selectedShopCategory = 'All';
      _currentIndex = 1; // Switch to Shop tab
    });
  }

  void _navigateToShop() {
    setState(() {
      _selectedShopCategory = 'All';
      _searchQuery = null;
      _currentIndex = 1;
    });
  }

  void _navigateToTrack() {
    setState(() {
      _selectedShopCategory = null;
      _searchQuery = null;
      _currentIndex = 2;
    });
  }

  void _openSearchOverlay() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => SearchScreen(
          onCategorySelected: _navigateToShopCategory,
          onSearchSubmitted: _navigateToShopSearch,
        ),
      ),
    );
  }

  // Show bottom sheet with user profile and logout option
  void _showUserAccountSheet(BuildContext context, AuthProvider auth) {
    final user = auth.user!;
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: Colors.black,
                backgroundImage: (user['image'] != null && user['image'].toString().isNotEmpty)
                    ? CachedNetworkImageProvider(user['image'])
                    : null,
                child: (user['image'] == null || user['image'].toString().isEmpty)
                    ? Text(
                        (user['name'] ?? 'U')[0].toUpperCase(),
                        style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
                      )
                    : null,
              ),
              const SizedBox(height: 12),
              Text(
                user['name'] ?? 'Customer',
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
              ),
              const SizedBox(height: 4),
              Text(
                user['email'] ?? '',
                style: TextStyle(color: Colors.grey[600], fontSize: 12),
              ),
              const SizedBox(height: 24),
              // 👤 My Profile Button
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  icon: const Icon(Icons.person_outline, size: 18),
                  label: const Text('MY PROFILE & ADDRESS', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.black)),
                  onPressed: () {
                    Navigator.pop(context); // Close bottom sheet
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const ProfileScreen()),
                    );
                  },
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.red[50],
                    foregroundColor: Colors.red,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  icon: const Icon(Icons.logout, size: 18),
                  label: const Text('LOGOUT', style: TextStyle(fontWeight: FontWeight.bold)),
                  onPressed: () {
                    auth.logout();
                    Navigator.pop(context);
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final List<Widget> screens = [
      HomeScreen(
        onCategoryTap: _navigateToShopCategory,
        onSearchTap: _navigateToShopSearch,
        onShopTap: _navigateToShop,
        onTrackTap: _navigateToTrack,
      ),
      ShopScreen(
        initialCategory: _selectedShopCategory,
        initialSearchQuery: _searchQuery,
      ),
      const TrackOrderScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        titleSpacing: _currentIndex == 1 ? NavigationToolbar.kMiddleSpacing : 16,
        centerTitle: _currentIndex == 1,
        title: _currentIndex == 1
            ? const Text(
                'SHOP',
                style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.5, fontSize: 17),
              )
            : GestureDetector(
                onTap: _openSearchOverlay,
                child: Container(
                  height: 40,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: Colors.grey[100],
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.grey.shade300),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.search, size: 19, color: Colors.grey[600]),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Search products, categories...',
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: Colors.grey[500],
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
        actions: [
          // 👤 User Account / Login Button
          Consumer<AuthProvider>(
            builder: (context, auth, _) {
              if (!auth.isLoggedIn) {
                return IconButton(
                  icon: const Icon(Icons.person_outline),
                  tooltip: 'Sign In',
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LoginScreen()),
                    );
                  },
                );
              }

              final user = auth.user!;
              final String? imageUrl = user['image'];

              return Padding(
                padding: const EdgeInsets.only(right: 4),
                child: GestureDetector(
                  onTap: () => _showUserAccountSheet(context, auth),
                  child: CircleAvatar(
                    radius: 14,
                    backgroundColor: Colors.black,
                    backgroundImage: (imageUrl != null && imageUrl.isNotEmpty)
                        ? CachedNetworkImageProvider(imageUrl)
                        : null,
                    child: (imageUrl == null || imageUrl.isEmpty)
                        ? Text(
                            (user['name'] ?? 'U')[0].toUpperCase(),
                            style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                          )
                        : null,
                  ),
                ),
              );
            },
          ),

          // 🛍️ Cart Button with Dynamic Badge
          Consumer<CartProvider>(
            builder: (context, cart, child) {
              return Stack(
                alignment: Alignment.center,
                children: [
                  IconButton(
                    icon: const Icon(Icons.shopping_bag_outlined),
                    onPressed: () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (context) => const CartScreen()),
                      );
                    },
                  ),
                  if (cart.cartCount > 0)
                    Positioned(
                      right: 8,
                      top: 8,
                      child: IgnorePointer(
                        child: Container(
                          padding: const EdgeInsets.all(4),
                          decoration: const BoxDecoration(color: Colors.black, shape: BoxShape.circle),
                          constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
                          child: Text(
                            '${cart.cartCount}',
                            style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
                            textAlign: TextAlign.center,
                          ),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
      body: screens[_currentIndex],
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) {
          setState(() {
            if (index != 1) {
              _selectedShopCategory = null;
              _searchQuery = null;
            }
            _currentIndex = index;
          });
        },
        selectedItemColor: Colors.black,
        unselectedItemColor: Colors.grey,
        backgroundColor: Colors.white,
        selectedLabelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.home_outlined), activeIcon: Icon(Icons.home), label: 'Home'),
          BottomNavigationBarItem(icon: Icon(Icons.grid_view_outlined), activeIcon: Icon(Icons.grid_view), label: 'Shop'),
          BottomNavigationBarItem(icon: Icon(Icons.local_shipping_outlined), activeIcon: Icon(Icons.local_shipping), label: 'Track'),
        ],
      ),
    );
  }
}

class HomeScreen extends StatefulWidget {
  final Function(String) onCategoryTap;
  final Function(String) onSearchTap;
  final VoidCallback onShopTap;
  final VoidCallback onTrackTap;

  const HomeScreen({
    super.key,
    required this.onCategoryTap,
    required this.onSearchTap,
    required this.onShopTap,
    required this.onTrackTap,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late Future<Map<String, dynamic>> _homeData;
  int _currentBannerIndex = 0;

  @override
  void initState() {
    super.initState();
    _homeData = ApiService.fetchHomeData();
  }

  void _handleBannerTap(
    Map<String, dynamic> banner,
    List categories,
    List allHomeProducts,
  ) {
    final String rawLink = (banner['link'] ?? '').toString().trim();
    if (rawLink.isEmpty) return;

    final Uri? uri = Uri.tryParse(rawLink);
    if (uri == null) return;

    final String path = uri.path.toLowerCase();
    final String? catParam = uri.queryParameters['category'];
    final String? searchParam = uri.queryParameters['search'];

    if (catParam != null && catParam.isNotEmpty) {
      String matchedCategory = catParam;
      for (final c in categories) {
        if (c is Map) {
          final name = (c['name'] ?? '').toString();
          final slug = (c['slug'] ?? '').toString();
          if (name.toLowerCase() == catParam.toLowerCase() ||
              slug.toLowerCase() == catParam.toLowerCase()) {
            matchedCategory = name;
            break;
          }
        }
      }
      widget.onCategoryTap(matchedCategory);
      return;
    }

    if (searchParam != null && searchParam.isNotEmpty) {
      widget.onSearchTap(searchParam);
      return;
    }

    if (path.startsWith('/products/')) {
      final String slugOrId = path.replaceFirst('/products/', '').split('/').first;
      for (final p in allHomeProducts) {
        if (p is Map<String, dynamic> &&
            (p['slug']?.toString().toLowerCase() == slugOrId ||
                p['_id']?.toString().toLowerCase() == slugOrId)) {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => ProductDetailScreen(product: p)),
          );
          return;
        }
      }
      widget.onSearchTap(slugOrId.replaceAll('-', ' '));
      return;
    }

    if (path == '/products' || path == '/shop') {
      widget.onShopTap();
      return;
    }

    if (path.contains('track')) {
      widget.onTrackTap();
      return;
    }

    if (path.contains('cart')) {
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const CartScreen()),
      );
      return;
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Map<String, dynamic>>(
      future: _homeData,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: Image.asset(
                    'assets/images/app_icon.png',
                    width: 110,
                    height: 110,
                    fit: BoxFit.cover,
                  ),
                ),
                const SizedBox(height: 20),
                const CircularProgressIndicator(color: Colors.black),
              ],
            ),
          );
        } else if (snapshot.hasError) {
          return Center(child: Text('Error: ${snapshot.error}'));
        } else if (!snapshot.hasData) {
          return const Center(child: Text('No store data available.'));
        }

        final data = snapshot.data!;
        final List banners = data['banners'] ?? [];
        final List categories = data['categories'] ?? [];
        final List flashOffers = data['flashOffers'] ?? [];
        final List bestSellers = data['bestSellers'] ?? [];
        final List newArrivals = data['newArrivals'] ?? [];

        return RefreshIndicator(
          onRefresh: () async {
            setState(() {
              _homeData = ApiService.fetchHomeData();
            });
          },
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
            // 1. Hero Banner Slider with Link & Bottom-Right Counter
                if (banners.isNotEmpty)
                  SizedBox(
                    height: 220,
                    child: Stack(
                      children: [
                        PageView.builder(
                          itemCount: banners.length,
                          onPageChanged: (index) {
                            setState(() => _currentBannerIndex = index);
                          },
                          itemBuilder: (context, index) {
                            final banner = banners[index];
                            return GestureDetector(
                              onTap: () => _handleBannerTap(
                                banner,
                                categories,
                                [...flashOffers, ...bestSellers, ...newArrivals],
                              ),
                              child: CachedNetworkImage(
                                imageUrl: banner['image'],
                                fit: BoxFit.cover,
                                width: double.infinity,
                                placeholder: (context, url) =>
                                    Container(color: Colors.grey[100]),
                              ),
                            );
                          },
                        ),
                        Positioned(
                          bottom: 12,
                          right: 12,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.65),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              '${(_currentBannerIndex < banners.length ? _currentBannerIndex : 0) + 1} / ${banners.length}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 0.5,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                const SizedBox(height: 24),

                // 2. Shop by Category Row (Tap navigates to filtered Shop tab)
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Text('SHOP BY CATEGORY', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14, letterSpacing: 1)),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 100,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: categories.length,
                    itemBuilder: (context, index) {
                      final cat = categories[index];
                      return GestureDetector(
                        onTap: () => widget.onCategoryTap(cat['name']),
                        child: Padding(
                          padding: const EdgeInsets.only(right: 16),
                          child: Column(
                            children: [
                              CircleAvatar(
                                radius: 32,
                                backgroundColor: Colors.grey[100],
                                backgroundImage: CachedNetworkImageProvider(cat['image']),
                              ),
                              const SizedBox(height: 6),
                              Text(cat['name'], style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),

                // 3. Flash Offers Horizontal List
                if (flashOffers.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 16),
                    child: Text('⚡ FLASH OFFERS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14, letterSpacing: 1, color: Colors.red)),
                  ),
                  const SizedBox(height: 12),
                  _buildHorizontalProductList(flashOffers),
                ],

                // 4. Best Sellers Horizontal List
                if (bestSellers.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 16),
                    child: Text('🏆 BEST SELLERS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14, letterSpacing: 1)),
                  ),
                  const SizedBox(height: 12),
                  _buildHorizontalProductList(bestSellers),
                ],

                const SizedBox(height: 24),

                // 5. New Arrivals Grid
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Text('✨ NEW ARRIVALS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14, letterSpacing: 1)),
                ),
                const SizedBox(height: 12),
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    childAspectRatio: 0.66,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                  ),
                  itemCount: newArrivals.length,
                  itemBuilder: (context, index) => ProductCard(product: newArrivals[index]),
                ),
                const SizedBox(height: 40),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildHorizontalProductList(List items) {
    return SizedBox(
      height: 255,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: items.length,
        itemBuilder: (context, index) {
          return Container(
            width: 165,
            margin: const EdgeInsets.only(right: 12),
            child: ProductCard(product: items[index]),
          );
        },
      ),
    );
  }
}