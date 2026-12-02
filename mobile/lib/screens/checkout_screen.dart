// lib/screens/checkout_screen.dart
import 'dart:io';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import '../providers/auth_provider.dart';
import '../providers/cart_provider.dart';
import '../services/api_service.dart';
import 'order_success_screen.dart';
import 'profile_screen.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _formKey = GlobalKey<FormState>();

  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _addressController = TextEditingController();
  final _couponController = TextEditingController();

  String _paymentMethod = 'COD'; // 'COD' or 'BankTransfer'
  File? _slipImage;

  String? _appliedCoupon;
  double _discountAmount = 0;
  bool _couponLoading = false;
  String? _couponError;

  Map<String, dynamic>? _settings;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadSettings();

    // ⚡ Auto-fill shipping details from user profile if logged in ⚡
    final auth = Provider.of<AuthProvider>(context, listen: false);
    if (auth.isLoggedIn && auth.user != null) {
      final user = auth.user!;
      _nameController.text = user['name'] ?? '';
      _emailController.text = user['email'] ?? '';
      _phoneController.text = user['phone'] ?? '';
      _addressController.text = user['address'] ?? '';
    }
  }

  Future<void> _loadSettings() async {
    try {
      final data = await ApiService.fetchSettings();
      if (mounted) setState(() => _settings = data);
    } catch (e) {
      debugPrint('Failed to load settings: $e');
    }
  }

  Future<void> _pickSlipImage() async {
    final picker = ImagePicker();
    final XFile? pickedFile = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (pickedFile != null) {
      setState(() => _slipImage = File(pickedFile.path));
    }
  }

  Future<void> _applyCoupon(double cartTotal) async {
    final code = _couponController.text.trim();
    final email = _emailController.text.trim();

    if (code.isEmpty) return;
    if (email.isEmpty) {
      setState(() => _couponError = 'Please enter your email address first.');
      return;
    }

    setState(() {
      _couponLoading = true;
      _couponError = null;
    });

    try {
      final result = await ApiService.validateCoupon(
        code: code,
        totalAmount: cartTotal,
        email: email,
      );
      setState(() {
        _appliedCoupon = result['code'];
        _discountAmount = (result['discountAmount'] as num).toDouble();
        _couponController.clear();
      });
    } catch (e) {
      setState(() {
        _couponError = e.toString().replaceAll('Exception: ', '');
        _appliedCoupon = null;
        _discountAmount = 0;
      });
    } finally {
      setState(() => _couponLoading = false);
    }
  }

  Future<void> _placeOrder(CartProvider cart, double deliveryFee, double finalTotal) async {
    if (!_formKey.currentState!.validate()) return;

    if (_paymentMethod == 'BankTransfer' && _slipImage == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please upload your bank deposit slip.'), backgroundColor: Colors.red),
      );
      return;
    }

    setState(() => _submitting = true);

    try {
      String? bankSlipUrl;
      if (_paymentMethod == 'BankTransfer' && _slipImage != null) {
        bankSlipUrl = await ApiService.uploadBankSlip(_slipImage!);
      }

      final orderId = await ApiService.placeOrder(
        customer: {
          'name': _nameController.text.trim(),
          'email': _emailController.text.trim(),
          'phone': _phoneController.text.trim(),
          'address': _addressController.text.trim(),
        },
        items: cart.items.map((e) => e.toJson()).toList(),
        totalAmount: finalTotal,
        couponCode: _appliedCoupon,
        discountAmount: _discountAmount,
        shippingFee: deliveryFee,
        paymentMethod: _paymentMethod,
        bankSlip: bankSlipUrl,
      );

      cart.clearCart();

      if (mounted) {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (context) => OrderSuccessScreen(orderId: orderId)),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceAll('Exception: ', '')), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _addressController.dispose();
    _couponController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cart = Provider.of<CartProvider>(context);
    final double subtotal = cart.cartTotal;

    final double flatDelivery = (_settings?['deliveryCharge'] as num?)?.toDouble() ?? 350;
    final double threshold = (_settings?['freeDeliveryThreshold'] as num?)?.toDouble() ?? 5000;
    final double deliveryCharge = subtotal >= threshold ? 0 : flatDelivery;
    final double finalTotal = subtotal + deliveryCharge - _discountAmount;

    return Scaffold(
      appBar: AppBar(
        title: const Text('CHECKOUT', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, letterSpacing: 1)),
        centerTitle: true,
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 1. Shipping Information
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('SHIPPING INFORMATION', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, letterSpacing: 1)),
                  if (Provider.of<AuthProvider>(context).isLoggedIn)
                    GestureDetector(
                      onTap: () async {
                        final auth = Provider.of<AuthProvider>(context, listen: false);
                        await Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const ProfileScreen()),
                        );
                        if (!mounted) return;
                        if (auth.user != null) {
                          setState(() {
                            _nameController.text = auth.user!['name'] ?? _nameController.text;
                            _emailController.text = auth.user!['email'] ?? _emailController.text;
                            _phoneController.text = auth.user!['phone'] ?? _phoneController.text;
                            _addressController.text = auth.user!['address'] ?? _addressController.text;
                          });
                        }
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.green[50],
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          '✓ Auto-filled • Edit',
                          style: TextStyle(
                            color: Colors.green[800],
                            fontSize: 10.5,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 14),
              _buildTextField(_nameController, 'Full Name *', Icons.person_outline),
              const SizedBox(height: 12),
              _buildTextField(_emailController, 'Email Address *', Icons.email_outlined, keyboardType: TextInputType.emailAddress),
              const SizedBox(height: 12),
              _buildTextField(_phoneController, 'Phone Number *', Icons.phone_outlined, keyboardType: TextInputType.phone),
              const SizedBox(height: 12),
              _buildTextField(_addressController, 'Delivery Address *', Icons.location_on_outlined, maxLines: 3),

              const SizedBox(height: 28),

              // 2. Promo Code
              const Text('HAVE A PROMO CODE?', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, letterSpacing: 1)),
              const SizedBox(height: 10),
              if (_appliedCoupon != null)
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.green[50],
                    border: Border.all(color: Colors.green.shade200),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('✔ Coupon $_appliedCoupon Applied!', style: TextStyle(color: Colors.green[800], fontWeight: FontWeight.bold, fontSize: 12)),
                      GestureDetector(
                        onTap: () => setState(() {
                          _appliedCoupon = null;
                          _discountAmount = 0;
                        }),
                        child: const Text('Remove', style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold, fontSize: 12)),
                      ),
                    ],
                  ),
                )
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _couponController,
                            textCapitalization: TextCapitalization.characters,
                            decoration: InputDecoration(
                              hintText: 'e.g. SAVE10',
                              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.black,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                          onPressed: _couponLoading ? null : () => _applyCoupon(subtotal),
                          child: Text(_couponLoading ? '...' : 'APPLY', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                        ),
                      ],
                    ),
                    if (_couponError != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Text(_couponError!, style: const TextStyle(color: Colors.red, fontSize: 11)),
                      ),
                  ],
                ),

              const SizedBox(height: 28),

              // 3. Payment Method
              const Text('PAYMENT METHOD', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, letterSpacing: 1)),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _buildPaymentOption('COD', '💵 Cash on Delivery'),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildPaymentOption('BankTransfer', '🏦 Bank Transfer'),
                  ),
                ],
              ),

              // Bank Details & Slip Upload
              if (_paymentMethod == 'BankTransfer') ...[
                const SizedBox(height: 16),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.grey[50],
                    border: Border.all(color: Colors.grey.shade200),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Our Bank Details:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                      const SizedBox(height: 6),
                      Text('• Bank: ${_settings?['bankName'] ?? 'Commercial Bank'}', style: const TextStyle(fontSize: 12)),
                      Text('• Account Name: ${_settings?['bankAccountName'] ?? 'The Store'}', style: const TextStyle(fontSize: 12)),
                      Text('• Account No: ${_settings?['bankAccountNumber'] ?? '1234567890'}', style: const TextStyle(fontSize: 12)),
                      Text('• Branch: ${_settings?['bankBranch'] ?? 'Colombo'}', style: const TextStyle(fontSize: 12)),
                      const SizedBox(height: 14),
                      SizedBox(
                        width: double.infinity,
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.upload_file),
                          label: Text(_slipImage == null ? 'Select Bank Slip Photo *' : 'Change Slip Photo'),
                          onPressed: _pickSlipImage,
                        ),
                      ),
                      if (_slipImage != null) ...[
                        const SizedBox(height: 12),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: Image.file(_slipImage!, height: 150, width: double.infinity, fit: BoxFit.cover),
                        ),
                      ],
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 28),

              // 4. Order Summary Box
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.grey[50],
                  border: Border.all(color: Colors.grey.shade200),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Column(
                  children: [
                    _buildSummaryRow('Subtotal', 'LKR ${subtotal.toStringAsFixed(0)}'),
                    if (_discountAmount > 0) ...[
                      const SizedBox(height: 8),
                      _buildSummaryRow('Discount ($_appliedCoupon)', '- LKR ${_discountAmount.toStringAsFixed(0)}', isDiscount: true),
                    ],
                    const SizedBox(height: 8),
                    _buildSummaryRow('Delivery Cost', deliveryCharge == 0 ? 'FREE' : 'LKR ${deliveryCharge.toStringAsFixed(0)}'),
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Grand Total', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                        Text('LKR ${finalTotal.toStringAsFixed(0)}', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 24),

              // Place Order Button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.black,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 18),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  onPressed: _submitting ? null : () => _placeOrder(cart, deliveryCharge, finalTotal),
                  child: _submitting
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('PLACE ORDER', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1)),
                ),
              ),
              const SizedBox(height: 30),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTextField(TextEditingController controller, String label, IconData icon, {TextInputType? keyboardType, int maxLines = 1}) {
    return TextFormField(
      controller: controller,
      keyboardType: keyboardType,
      maxLines: maxLines,
      validator: (val) => (val == null || val.trim().isEmpty) ? 'This field is required' : null,
      decoration: InputDecoration(
        labelText: label,
        prefixIcon: Icon(icon, size: 20),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  Widget _buildPaymentOption(String value, String label) {
    final isSelected = _paymentMethod == value;
    return GestureDetector(
      onTap: () => setState(() => _paymentMethod = value),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
        decoration: BoxDecoration(
          color: isSelected ? Colors.grey[100] : Colors.white,
          border: Border.all(color: isSelected ? Colors.black : Colors.grey.shade300, width: isSelected ? 2 : 1),
          borderRadius: BorderRadius.circular(12),
        ),
        alignment: Alignment.center,
        child: Text(label, style: TextStyle(fontWeight: isSelected ? FontWeight.bold : FontWeight.w500, fontSize: 12)),
      ),
    );
  }

  Widget _buildSummaryRow(String title, String value, {bool isDiscount = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(title, style: TextStyle(color: isDiscount ? Colors.red : Colors.grey[600], fontSize: 13)),
        Text(value, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: isDiscount ? Colors.red : Colors.black)),
      ],
    );
  }
}