// lib/screens/support_screen.dart
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../widgets/liquid_glass.dart';
import 'track_order_screen.dart';

class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});

  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  static const List<String> _reasons = [
    'Ordered by mistake',
    'Found a better price',
    'Delivery takes too long',
    'Ordered the wrong product',
    'Changed my mind',
    'Other',
  ];

  String _sellerWhatsApp = '';
  String _contactEmail = '';
  bool _loadingSettings = true;

  List<dynamic> _userOrders = [];
  final _orderIdController = TextEditingController();
  final _phoneController = TextEditingController();
  final _messageController = TextEditingController();
  String _selectedReason = _reasons[0];
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadInitialData();
  }

  Future<void> _loadInitialData() async {
    try {
      final settings = await ApiService.fetchSettings();
      final rawWa = (settings['whatsappNumber'] ?? '').toString();
      final cleanedWa = rawWa.replaceAll(RegExp(r'[^\d]'), '');
      if (mounted) {
        setState(() {
          _sellerWhatsApp = cleanedWa;
          _contactEmail = (settings['contactEmail'] ?? '').toString();
          _loadingSettings = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingSettings = false);
    }

    if (!mounted) return;
    final auth = Provider.of<AuthProvider>(context, listen: false);
    if (auth.isLoggedIn && auth.token != null) {
      _phoneController.text = (auth.user?['phone'] ?? '').toString();
      try {
        final orders = await ApiService.fetchUserOrders(auth.token!);
        if (mounted) {
          setState(() {
            _userOrders = orders;
            if (orders.isNotEmpty && _orderIdController.text.isEmpty) {
              _orderIdController.text = (orders[0]['_id'] ?? '').toString();
            }
          });
        }
      } catch (_) {}
    }
  }

  @override
  void dispose() {
    _orderIdController.dispose();
    _phoneController.dispose();
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _openWhatsAppUrl(String url) async {
    final uri = Uri.parse(url);
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not open WhatsApp on this device.'),
          backgroundColor: Colors.black,
        ),
      );
    }
  }

  Future<void> _openDirectWhatsApp() async {
    if (_sellerWhatsApp.length < 8) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Seller WhatsApp number is not configured.'),
          backgroundColor: Colors.black,
        ),
      );
      return;
    }
    final text = Uri.encodeComponent(
      'Hello, I need assistance with my order at The Lumos Store.',
    );
    await _openWhatsAppUrl('https://wa.me/$_sellerWhatsApp?text=$text');
  }

  Future<void> _submitWhatsAppCancelRequest() async {
    final auth = Provider.of<AuthProvider>(context, listen: false);
    final orderId = _orderIdController.text.trim();
    final phone = _phoneController.text.trim();

    if (orderId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please enter or select your Order Number.'),
          backgroundColor: Colors.black,
        ),
      );
      return;
    }

    if (!auth.isLoggedIn && phone.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please enter the checkout phone number.'),
          backgroundColor: Colors.black,
        ),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      final res = await ApiService.createWhatsAppCancelRequest(
        orderId: orderId,
        reason: _selectedReason,
        message: _messageController.text.trim(),
        phone: phone,
        token: auth.token,
      );

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'WhatsApp request prepared. Order stays active until seller approves cancellation.',
          ),
          backgroundColor: Colors.black,
          duration: Duration(seconds: 4),
        ),
      );

      final String waUrl = (res['whatsappUrl'] ?? '').toString();
      if (waUrl.isNotEmpty) {
        await _openWhatsAppUrl(waUrl);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceAll('Exception: ', '')),
            backgroundColor: Colors.black,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = Provider.of<AuthProvider>(context);

    return Scaffold(
      backgroundColor: const Color(0xFFF7F7F8),
      appBar: AppBar(
        backgroundColor: Colors.white.withValues(alpha: 0.9),
        surfaceTintColor: Colors.transparent,
        title: const Text(
          'SUPPORT & HELP',
          style: TextStyle(
              fontSize: 15, fontWeight: FontWeight.w900, letterSpacing: 1),
        ),
        centerTitle: true,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Quick Support Actions
            Row(
              children: [
                Expanded(
                  child: GlassTapScale(
                    onTap: _loadingSettings ? null : _openDirectWhatsApp,
                    child: Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                            color: Colors.black.withValues(alpha: 0.07)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: const Color(0xFF25D366).withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(Icons.chat_bubble_outline,
                                color: Color(0xFF128C7E), size: 20),
                          ),
                          const SizedBox(height: 10),
                          const Text(
                            'WhatsApp Support',
                            style: TextStyle(
                                fontWeight: FontWeight.w900, fontSize: 13),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Chat with seller',
                            style: TextStyle(
                                fontSize: 11, color: Colors.grey[500]),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: GlassTapScale(
                    onTap: () {
                      Navigator.push(
                        context,
                        glassRoute(const TrackOrderScreen(showAppBar: true)),
                      );
                    },
                    child: Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                            color: Colors.black.withValues(alpha: 0.07)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF3F3F5),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(Icons.local_shipping_outlined,
                                color: Colors.black, size: 20),
                          ),
                          const SizedBox(height: 10),
                          const Text(
                            'Track My Order',
                            style: TextStyle(
                                fontWeight: FontWeight.w900, fontSize: 13),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Lookup & cancel',
                            style: TextStyle(
                                fontSize: 11, color: Colors.grey[500]),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 14),

            // General Inquiry Card
            if (_contactEmail.isNotEmpty)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border:
                      Border.all(color: Colors.black.withValues(alpha: 0.06)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.email_outlined, size: 19),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'General Inquiry: $_contactEmail',
                        style: const TextStyle(
                            fontSize: 12.5, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
              ),

            const SizedBox(height: 18),

            // Request Order Cancellation via WhatsApp
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(22),
                border:
                    Border.all(color: Colors.black.withValues(alpha: 0.07)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'REQUEST ORDER CANCELLATION VIA WHATSAPP',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 0.8,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'We verify your order from the database and pre-fill your WhatsApp message. Sending WhatsApp does not automatically cancel your order.',
                    style: TextStyle(
                        fontSize: 11.5, color: Colors.grey[600], height: 1.45),
                  ),
                  const SizedBox(height: 16),

                  if (auth.isLoggedIn && _userOrders.isNotEmpty) ...[
                    DropdownButtonFormField<String>(
                      initialValue: _userOrders.any(
                              (o) => o['_id']?.toString() == _orderIdController.text)
                          ? _orderIdController.text
                          : null,
                      decoration: InputDecoration(
                        labelText: 'Select Order *',
                        filled: true,
                        fillColor: const Color(0xFFF7F7F8),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: BorderSide.none,
                        ),
                      ),
                      items: _userOrders.map((o) {
                        final id = (o['_id'] ?? '').toString();
                        final shortId = id.length > 8
                            ? id.substring(id.length - 8).toUpperCase()
                            : id;
                        return DropdownMenuItem<String>(
                          value: id,
                          child: Text(
                            '#$shortId • ${o['status']} (LKR ${(o['totalAmount'] as num? ?? 0).toStringAsFixed(0)})',
                            style: const TextStyle(fontSize: 12.5),
                          ),
                        );
                      }).toList(),
                      onChanged: (val) {
                        if (val != null) {
                          setState(() => _orderIdController.text = val);
                        }
                      },
                    ),
                    const SizedBox(height: 12),
                  ] else ...[
                    TextField(
                      controller: _orderIdController,
                      decoration: InputDecoration(
                        labelText: 'Order Number *',
                        hintText: 'Order ID or last 8 chars',
                        filled: true,
                        fillColor: const Color(0xFFF7F7F8),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _phoneController,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: 'Checkout Phone Number *',
                        hintText: 'e.g. 0771234567',
                        filled: true,
                        fillColor: const Color(0xFFF7F7F8),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],

                  DropdownButtonFormField<String>(
                    initialValue: _selectedReason,
                    decoration: InputDecoration(
                      labelText: 'Cancellation Reason *',
                      filled: true,
                      fillColor: const Color(0xFFF7F7F8),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide.none,
                      ),
                    ),
                    items: _reasons
                        .map((r) => DropdownMenuItem(
                            value: r,
                            child: Text(r, style: const TextStyle(fontSize: 13))))
                        .toList(),
                    onChanged: (val) {
                      if (val != null) setState(() => _selectedReason = val);
                    },
                  ),
                  const SizedBox(height: 12),

                  TextField(
                    controller: _messageController,
                    maxLines: 3,
                    decoration: InputDecoration(
                      labelText: 'Additional Message (Optional)',
                      hintText: 'Any extra instructions...',
                      filled: true,
                      fillColor: const Color(0xFFF7F7F8),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),

                  GlassTapScale(
                    onTap: _submitting || _loadingSettings
                        ? null
                        : _submitWhatsAppCancelRequest,
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(vertical: 15),
                      decoration: BoxDecoration(
                        color: Colors.black,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      alignment: Alignment.center,
                      child: _submitting
                          ? const SizedBox(
                              height: 18,
                              width: 18,
                              child: CircularProgressIndicator(
                                  color: Colors.white, strokeWidth: 2),
                            )
                          : const Text(
                              'SEND REQUEST VIA WHATSAPP',
                              style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w900,
                                fontSize: 12,
                                letterSpacing: 0.8,
                              ),
                            ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
