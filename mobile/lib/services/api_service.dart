// lib/services/api_service.dart
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

class ApiService {
  static const String baseUrl = "https://lumosstore.vercel.app/api";

  // Fetch all home screen data in one request
  static Future<Map<String, dynamic>> fetchHomeData() async {
    final response = await http.get(Uri.parse('$baseUrl/mobile/home'));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception('Failed to load store data');
    }
  }

  // Fetch all products with populated category and brand
  static Future<List<dynamic>> fetchAllProducts() async {
    var response = await http.get(Uri.parse('$baseUrl/admin/products'));
    if (response.statusCode != 200) {
      response = await http.get(Uri.parse('$baseUrl/products'));
    }

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is List) return decoded;
      return [];
    } else {
      throw Exception('Failed to load products');
    }
  }

  // Fetch all categories
  static Future<List<dynamic>> fetchCategories() async {
    final response = await http.get(Uri.parse('$baseUrl/admin/categories'));
    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is List) return decoded;
      return [];
    } else {
      throw Exception('Failed to load categories');
    }
  }

  // Fetch store settings
  static Future<Map<String, dynamic>> fetchSettings() async {
    final response = await http.get(Uri.parse('$baseUrl/settings'));

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception('Failed to load store settings');
    }
  }

  // Validate coupon code
  static Future<Map<String, dynamic>> validateCoupon({
    required String code,
    required double totalAmount,
    required String email,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/coupons/validate'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'code': code,
        'totalAmount': totalAmount,
        'email': email,
      }),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Invalid coupon');
    }
  }

  // Upload bank slip image to Cloudinary
  static Future<String> uploadBankSlip(File imageFile) async {
    final request = http.MultipartRequest('POST', Uri.parse('$baseUrl/admin/upload'));
    request.files.add(await http.MultipartFile.fromPath('file', imageFile.path));

    final streamedResponse = await request.send();
    final response = await http.Response.fromStream(streamedResponse);

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return data['url'];
    } else {
      throw Exception('Bank slip upload failed');
    }
  }

  // Place final order
  static Future<String> placeOrder({
    required Map<String, dynamic> customer,
    required List<Map<String, dynamic>> items,
    required double totalAmount,
    String? couponCode,
    double discountAmount = 0,
    double shippingFee = 0,
    required String paymentMethod,
    String? bankSlip,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/checkout'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'customer': customer,
        'items': items,
        'totalAmount': totalAmount,
        'couponCode': couponCode,
        'discountAmount': discountAmount,
        'shippingFee': shippingFee,
        'paymentMethod': paymentMethod,
        'bankSlip': bankSlip,
      }),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 201) {
      return data['orderId'];
    } else {
      throw Exception(data['error'] ?? 'Failed to place order');
    }
  }

  // Track order by Order ID
  static Future<Map<String, dynamic>> trackOrder(String orderId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/orders/track'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'orderId': orderId.trim()}),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Order not found');
    }
  }
}