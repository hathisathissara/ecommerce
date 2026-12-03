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
    var response = await http.get(Uri.parse('$baseUrl/admin/products?limit=1000'));
    if (response.statusCode != 200) {
      response = await http.get(Uri.parse('$baseUrl/products'));
    }

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is List) return decoded;
      if (decoded is Map && decoded['products'] is List) {
        return decoded['products'] as List<dynamic>;
      }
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

  // Place final order (supports both Guest and Authenticated users)
  static Future<String> placeOrder({
    required Map<String, dynamic> customer,
    required List<Map<String, dynamic>> items,
    required double totalAmount,
    String? couponCode,
    double discountAmount = 0,
    double shippingFee = 0,
    required String paymentMethod,
    String? bankSlip,
    String? token,
  }) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final response = await http.post(
      Uri.parse('$baseUrl/checkout'),
      headers: headers,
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

  // Track order by Order ID (with authenticated token OR Checkout Phone verification for guests)
  static Future<Map<String, dynamic>> trackOrder(
    String orderId, {
    String? phone,
    String? token,
  }) async {
    final bool hasPhone = phone != null && phone.trim().isNotEmpty;
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final response = await http.post(
      Uri.parse('$baseUrl/orders/track'),
      headers: headers,
      body: jsonEncode({
        'orderId': orderId.trim(),
        if (hasPhone) 'phone': phone.trim(),
        'requirePhoneVerification': true,
      }),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Order not found');
    }
  }

  // Cancel an eligible order (or submit cancellation request for paid Bank Transfer)
  static Future<Map<String, dynamic>> cancelOrder({
    required String orderId,
    required String reason,
    String comments = '',
    String phone = '',
    String? token,
  }) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final response = await http.post(
      Uri.parse('$baseUrl/orders/cancel'),
      headers: headers,
      body: jsonEncode({
        'orderId': orderId.trim(),
        'reason': reason,
        'comments': comments.trim(),
        'phone': phone.trim(),
      }),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Failed to cancel order');
    }
  }

  // Prepare verified WhatsApp cancellation request using seller's DB WhatsApp number
  static Future<Map<String, dynamic>> createWhatsAppCancelRequest({
    required String orderId,
    required String reason,
    String message = '',
    String phone = '',
    String? token,
  }) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final response = await http.post(
      Uri.parse('$baseUrl/orders/whatsapp-cancel-request'),
      headers: headers,
      body: jsonEncode({
        'orderId': orderId.trim(),
        'reason': reason,
        'message': message.trim(),
        'phone': phone.trim(),
      }),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Failed to prepare WhatsApp request');
    }
  }

  // Search products and categories (matches website SearchOverlay)
  static Future<Map<String, dynamic>> searchProducts(String query) async {
    final trimmed = query.trim();
    if (trimmed.isEmpty) {
      return {'products': [], 'categories': []};
    }

    final response = await http.get(
      Uri.parse('$baseUrl/products/search?q=${Uri.encodeQueryComponent(trimmed)}'),
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception('Search failed');
    }
  }

  // Customer Email/Password Login
  static Future<Map<String, dynamic>> loginCustomer({
    required String email,
    required String password,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/mobile/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Login failed');
    }
  }

  // Customer Email/Password Registration
  static Future<Map<String, dynamic>> registerCustomer({
    required String name,
    required String email,
    required String password,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'name': name, 'email': email, 'password': password}),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 201) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Registration failed');
    }
  }

  // Verify Google ID Token with Next.js backend
  static Future<Map<String, dynamic>> loginWithGoogle(String idToken) async {
    final response = await http.post(
      Uri.parse('$baseUrl/mobile/auth/social'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'provider': 'google', 'idToken': idToken}),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Google Sign-In failed');
    }
  }

  // Fetch current logged-in user profile from database
  static Future<Map<String, dynamic>?> fetchProfile(String token) async {
    final response = await http.get(
      Uri.parse('$baseUrl/auth/me'),
      headers: {
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      if (data is Map<String, dynamic> && data['user'] is Map<String, dynamic>) {
        return data['user'] as Map<String, dynamic>;
      }
    }
    return null;
  }

  // Fetch logged-in user's order history
  static Future<List<dynamic>> fetchUserOrders(String token) async {
    final response = await http.get(
      Uri.parse('$baseUrl/user/orders'),
      headers: {
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is List) return decoded;
      return [];
    } else {
      throw Exception('Failed to load your orders');
    }
  }

  // Fetch logged-in user's wishlist from database
  static Future<List<Map<String, dynamic>>> fetchWishlist(String token) async {
    final response = await http.get(
      Uri.parse('$baseUrl/user/wishlist'),
      headers: {
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['wishlist'] is List) {
        return (decoded['wishlist'] as List)
            .whereType<Map<String, dynamic>>()
            .toList();
      }
      return [];
    } else {
      throw Exception('Failed to load wishlist');
    }
  }

  // Toggle product in user's database wishlist
  static Future<List<Map<String, dynamic>>> toggleWishlistItem(
    String token,
    String productId,
  ) async {
    final response = await http.post(
      Uri.parse('$baseUrl/user/wishlist'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({'productId': productId}),
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['wishlist'] is List) {
        return (decoded['wishlist'] as List)
            .whereType<Map<String, dynamic>>()
            .toList();
      }
      return [];
    } else {
      throw Exception('Failed to update wishlist');
    }
  }

  // Update customer profile (Name, Phone, Address, City, Postal Code)
  static Future<Map<String, dynamic>> updateProfile({
    required String token,
    required String name,
    required String phone,
    required String address,
    String city = '',
    String postalCode = '',
  }) async {
    final response = await http.put(
      Uri.parse('$baseUrl/auth/profile'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({
        'name': name,
        'phone': phone,
        'address': address,
        'city': city,
        'postalCode': postalCode,
      }),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return data;
    } else {
      throw Exception(data['error'] ?? 'Failed to update profile');
    }
  }

  // Fetch authenticated user's cart from database
  static Future<List<Map<String, dynamic>>> fetchCart(String token) async {
    final response = await http.get(
      Uri.parse('$baseUrl/user/cart'),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['items'] is List) {
        return (decoded['items'] as List)
            .whereType<Map<String, dynamic>>()
            .toList();
      }
      return [];
    } else {
      throw Exception('Failed to load cart');
    }
  }

  // Replace authenticated user's cart in database
  static Future<List<Map<String, dynamic>>> saveCart(
    String token,
    List<Map<String, dynamic>> items,
  ) async {
    final response = await http.put(
      Uri.parse('$baseUrl/user/cart'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({'items': items}),
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['items'] is List) {
        return (decoded['items'] as List)
            .whereType<Map<String, dynamic>>()
            .toList();
      }
      return [];
    } else {
      throw Exception('Failed to save cart');
    }
  }

  // Merge guest cart into authenticated user's backend cart
  static Future<List<Map<String, dynamic>>> mergeCart(
    String token,
    List<Map<String, dynamic>> items,
  ) async {
    final response = await http.post(
      Uri.parse('$baseUrl/user/cart'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({'items': items}),
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['items'] is List) {
        return (decoded['items'] as List)
            .whereType<Map<String, dynamic>>()
            .toList();
      }
      return [];
    } else {
      throw Exception('Failed to merge cart');
    }
  }

  // Clear authenticated user's backend cart
  static Future<void> clearRemoteCart(String token) async {
    await http.delete(
      Uri.parse('$baseUrl/user/cart'),
      headers: {'Authorization': 'Bearer $token'},
    );
  }
}