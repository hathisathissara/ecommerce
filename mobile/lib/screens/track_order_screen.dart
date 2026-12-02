// lib/screens/track_order_screen.dart
import 'package:material_ui/material_ui.dart';
import '../services/api_service.dart';

class TrackOrderScreen extends StatefulWidget {
  final String? initialOrderId;
  final bool showAppBar;

  const TrackOrderScreen({
    super.key,
    this.initialOrderId,
    this.showAppBar = false,
  });

  @override
  State<TrackOrderScreen> createState() => _TrackOrderScreenState();
}

class _TrackOrderScreenState extends State<TrackOrderScreen> {
  final _orderIdController = TextEditingController();
  Map<String, dynamic>? _order;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    if (widget.initialOrderId != null && widget.initialOrderId!.trim().isNotEmpty) {
      _orderIdController.text = widget.initialOrderId!.trim();
      WidgetsBinding.instance.addPostFrameCallback((_) => _trackOrder());
    }
  }

  Future<void> _trackOrder() async {
    final id = _orderIdController.text.trim();
    if (id.isEmpty) return;

    setState(() {
      _loading = true;
      _error = null;
      _order = null;
    });

    try {
      final result = await ApiService.trackOrder(id);
      if (mounted) setState(() => _order = result);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceAll('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  int _getStep(String status) {
    if (status == 'Pending') return 1;
    if (status == 'Processing') return 2;
    if (status == 'Shipped') return 3;
    return 0; // Cancelled
  }

  @override
  void dispose() {
    _orderIdController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final String status = _order?['status'] ?? '';
    final int currentStep = _getStep(status);

    final content = SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Track Your Order 📦',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 6),
          Text(
            'Enter your Order ID below to check live delivery status.',
            style: TextStyle(fontSize: 12, color: Colors.grey[500]),
          ),
          const SizedBox(height: 20),

          // Search Box
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _orderIdController,
                  decoration: InputDecoration(
                    hintText: 'Paste Order ID here...',
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.black,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: _loading ? null : _trackOrder,
                child: Text(_loading ? '...' : 'TRACK', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
              ),
            ],
          ),

          if (_error != null) ...[
            const SizedBox(height: 16),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Colors.red[50], borderRadius: BorderRadius.circular(10)),
              child: Text(_error!, style: const TextStyle(color: Colors.red, fontSize: 12, fontWeight: FontWeight.bold)),
            ),
          ],

          // Order Details & Visual Status Timeline
          if (_order != null) ...[
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border.all(color: Colors.grey.shade200),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Hello, ${_order!['customer']?['name'] ?? 'Customer'}',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                  ),
                  const SizedBox(height: 4),
                  Text('Order ID: ${_order!['_id']}', style: TextStyle(fontSize: 11, color: Colors.grey[500])),
                  const Divider(height: 28),

                  if (status == 'Cancelled')
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(color: Colors.red[50], borderRadius: BorderRadius.circular(12)),
                      child: const Text(
                        '❌ This order has been Cancelled.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold),
                      ),
                    )
                  else
                    Column(
                      children: [
                        _buildTimelineStep(1, 'Pending ⏳', 'Order received & awaiting verification', currentStep >= 1),
                        _buildTimelineStep(2, 'Processing ⚙️', 'Order is being packed for dispatch', currentStep >= 2),
                        _buildTimelineStep(3, 'Shipped 🚚', 'Handed over to courier for delivery', currentStep >= 3, isLast: true),
                      ],
                    ),

                  const Divider(height: 28),
                  const Text('ORDER ITEMS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey)),
                  const SizedBox(height: 10),
                  ...((_order!['items'] as List?) ?? []).map((item) => Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text('• ${item['name']}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                            ),
                            Text('x${item['quantity']}', style: TextStyle(fontSize: 12, color: Colors.grey[600], fontWeight: FontWeight.bold)),
                          ],
                        ),
                      )),
                  const Divider(height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Total Bill', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                      Text(
                        'LKR ${(_order!['totalAmount'] as num? ?? 0).toStringAsFixed(0)}',
                        style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );

    if (widget.showAppBar) {
      return Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(
          title: const Text(
            'TRACK ORDER',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, letterSpacing: 1),
          ),
          centerTitle: true,
        ),
        body: content,
      );
    }

    return content;
  }

  Widget _buildTimelineStep(int stepNum, String title, String subtitle, bool isActive, {bool isLast = false}) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Column(
          children: [
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: isActive ? Colors.black : Colors.grey[200],
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: Text(
                '$stepNum',
                style: TextStyle(color: isActive ? Colors.white : Colors.grey[600], fontWeight: FontWeight.bold, fontSize: 12),
              ),
            ),
            if (!isLast)
              Container(
                width: 2,
                height: 30,
                color: isActive ? Colors.black : Colors.grey[200],
              ),
          ],
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: isActive ? Colors.black : Colors.grey)),
              Text(subtitle, style: TextStyle(fontSize: 11, color: Colors.grey[500])),
              const SizedBox(height: 12),
            ],
          ),
        ),
      ],
    );
  }
}