// lib/screens/my_orders_screen.dart
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../widgets/liquid_glass.dart';
import 'login_screen.dart';
import 'order_detail_screen.dart';
import 'track_order_screen.dart';

class MyOrdersScreen extends StatefulWidget {
  final bool showAppBar;

  const MyOrdersScreen({super.key, this.showAppBar = true});

  @override
  State<MyOrdersScreen> createState() => _MyOrdersScreenState();
}

class _MyOrdersScreenState extends State<MyOrdersScreen> {
  List<dynamic> _orders = [];
  bool _loading = true;
  String? _error;
  String _statusFilter = 'All';

  static const List<String> _filters = [
    'All',
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
  ];

  @override
  void initState() {
    super.initState();
    _loadOrders();
  }

  Future<void> _loadOrders() async {
    final token = Provider.of<AuthProvider>(context, listen: false).token;
    if (token == null) {
      setState(() {
        _loading = false;
        _error = 'Please sign in to view your orders.';
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final orders = await ApiService.fetchUserOrders(token);
      if (mounted) {
        setState(() {
          _orders = orders;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceAll('Exception: ', '');
          _loading = false;
        });
      }
    }
  }

  List<dynamic> get _filteredOrders {
    if (_statusFilter == 'All') return _orders;
    return _orders.where((o) => o is Map && o['status'] == _statusFilter).toList();
  }

  Future<void> _openOrderDetails(Map<String, dynamic> order) async {
    await Navigator.push(
      context,
      glassRoute(OrderDetailScreen(order: order)),
    );
    if (mounted) _loadOrders();
  }

  @override
  Widget build(BuildContext context) {
    final auth = Provider.of<AuthProvider>(context);
    final displayed = _filteredOrders;

    final Widget bodyContent = !auth.isLoggedIn
        ? Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: Colors.grey[100],
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.receipt_long_outlined, size: 52, color: Colors.grey[400]),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'Sign In to View Your Orders',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'View your order history or track any order by its Order ID.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: Colors.grey[500]),
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.black,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 15),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      onPressed: () async {
                        await Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const LoginScreen()),
                        );
                        if (mounted) _loadOrders();
                      },
                      child: const Text('SIGN IN', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1)),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.black,
                        side: const BorderSide(color: Colors.black),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      icon: const Icon(Icons.local_shipping_outlined, size: 18),
                      label: const Text('TRACK ORDER BY ID', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 0.5)),
                      onPressed: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const TrackOrderScreen(showAppBar: true)),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          )
        : _loading
            ? const Center(child: CircularProgressIndicator(color: Colors.black))
            : _error != null
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.error_outline, size: 48, color: Colors.red[300]),
                          const SizedBox(height: 12),
                          Text(_error!, textAlign: TextAlign.center),
                          const SizedBox(height: 16),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.black,
                              foregroundColor: Colors.white,
                            ),
                            onPressed: _loadOrders,
                            child: const Text('RETRY'),
                          ),
                        ],
                      ),
                    ),
                  )
                : Column(
                    children: [
                      if (_orders.isNotEmpty)
                        SizedBox(
                          height: 52,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            itemCount: _filters.length,
                            itemBuilder: (context, index) {
                              final status = _filters[index];
                              final selected = _statusFilter == status;
                              return Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: ChoiceChip(
                                  label: Text(status),
                                  selected: selected,
                                  selectedColor: Colors.black,
                                  backgroundColor: Colors.white,
                                  labelStyle: TextStyle(
                                    color: selected ? Colors.white : Colors.black87,
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                  ),
                                  onSelected: (_) => setState(() => _statusFilter = status),
                                ),
                              );
                            },
                          ),
                        ),
                      Expanded(
                        child: displayed.isEmpty
                            ? Center(
                                child: Padding(
                                  padding: const EdgeInsets.all(24),
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Icon(Icons.shopping_bag_outlined,
                                          size: 64, color: Colors.grey[300]),
                                      const SizedBox(height: 14),
                                      Text(
                                        _orders.isEmpty
                                            ? 'No orders placed yet'
                                            : 'No $_statusFilter orders found',
                                        style: const TextStyle(
                                          fontSize: 16,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                      const SizedBox(height: 6),
                                      Text(
                                        'Your order history will appear here once you place an order.',
                                        textAlign: TextAlign.center,
                                        style: TextStyle(fontSize: 12, color: Colors.grey[500]),
                                      ),
                                    ],
                                  ),
                                ),
                              )
                            : RefreshIndicator(
                                onRefresh: _loadOrders,
                                child: ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: displayed.length,
                                  itemBuilder: (context, index) {
                                    final order = displayed[index] as Map<String, dynamic>;
                                    return _buildOrderCard(order);
                                  },
                                ),
                              ),
                      ),
                    ],
                  );

    if (!widget.showAppBar) {
      return bodyContent;
    }

    return Scaffold(
      backgroundColor: Colors.grey[50],
      appBar: AppBar(
        title: const Text(
          'MY ORDERS',
          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, letterSpacing: 1),
        ),
        centerTitle: true,
      ),
      body: bodyContent,
    );
  }

  Widget _buildOrderCard(Map<String, dynamic> order) {
    final String orderId = (order['_id'] ?? '').toString();
    final String shortId =
        orderId.length > 8 ? orderId.substring(orderId.length - 8).toUpperCase() : orderId;
    final String status = (order['status'] ?? 'Pending').toString();
    final List items = (order['items'] is List) ? order['items'] : [];
    final num total = (order['totalAmount'] as num?) ?? 0;
    final String createdAt = (order['createdAt'] ?? '').toString();
    final String dateLabel = createdAt.length >= 10 ? createdAt.substring(0, 10) : '';

    final int step = status == 'Pending'
        ? 1
        : status == 'Processing'
            ? 2
            : status == 'Shipped'
                ? 3
                : 0;

    Color badgeBg = Colors.amber.shade50;
    Color badgeText = Colors.amber.shade800;
    if (status == 'Processing') {
      badgeBg = Colors.blue.shade50;
      badgeText = Colors.blue.shade700;
    } else if (status == 'Shipped') {
      badgeBg = Colors.green.shade50;
      badgeText = Colors.green.shade700;
    } else if (status == 'Cancelled') {
      badgeBg = Colors.red.shade50;
      badgeText = Colors.red.shade700;
    }

    return GestureDetector(
      onTap: () => _openOrderDetails(order),
      child: Container(
        margin: const EdgeInsets.only(bottom: 14),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: Colors.grey.shade200),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Order #$shortId',
                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14),
                    ),
                    if (dateLabel.isNotEmpty)
                      Text(
                        'Placed on $dateLabel',
                        style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                      ),
                  ],
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: badgeBg,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    status.toUpperCase(),
                    style: TextStyle(
                      color: badgeText,
                      fontSize: 10,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 0.5,
                    ),
                  ),
                ),
              ],
            ),

            if (status != 'Cancelled') ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  _buildProgressBar('Pending', step >= 1),
                  const SizedBox(width: 6),
                  _buildProgressBar('Processing', step >= 2),
                  const SizedBox(width: 6),
                  _buildProgressBar('Shipped', step >= 3),
                ],
              ),
            ],

            const Divider(height: 24),

            // Items preview (up to 3)
            ...items.take(3).map((item) {
              final String image = (item['image'] ?? '').toString();
              final num itemPrice = (item['price'] as num?) ?? 0;
              final int qty = (item['quantity'] as num?)?.toInt() ?? 1;
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: image.isNotEmpty
                          ? CachedNetworkImage(
                              imageUrl: image,
                              width: 46,
                              height: 46,
                              fit: BoxFit.cover,
                            )
                          : Container(width: 46, height: 46, color: Colors.grey[100]),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (item['name'] ?? '').toString(),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                          ),
                          Text(
                            'Qty: $qty × LKR ${itemPrice.toStringAsFixed(0)}',
                            style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            }),
            if (items.length > 3)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                  '+ ${items.length - 3} more item(s)',
                  style: TextStyle(fontSize: 11, color: Colors.grey[500], fontWeight: FontWeight.w600),
                ),
              ),

            const Divider(height: 16),

            // Footer: Total + Track Action
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Total: LKR ${total.toStringAsFixed(0)}',
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                  decoration: BoxDecoration(
                    color: Colors.black,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Text(
                    'View / Manage →',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildProgressBar(String label, bool active) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            height: 4,
            decoration: BoxDecoration(
              color: active ? Colors.black : Colors.grey[200],
              borderRadius: BorderRadius.circular(4),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: TextStyle(
              fontSize: 9.5,
              fontWeight: FontWeight.bold,
              color: active ? Colors.black : Colors.grey[400],
            ),
          ),
        ],
      ),
    );
  }
}
