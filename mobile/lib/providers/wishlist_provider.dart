// lib/providers/wishlist_provider.dart
import 'package:flutter/foundation.dart';
import '../services/api_service.dart';

class WishlistProvider with ChangeNotifier {
  List<Map<String, dynamic>> _items = [];
  String? _authToken;
  bool _isLoading = false;

  List<Map<String, dynamic>> get items => _items;
  int get wishlistCount => _items.length;
  bool get isLoading => _isLoading;

  void syncWithAuth(String? token) {
    if (_authToken == token) return;
    _authToken = token;

    if (token == null) {
      _items = [];
      _isLoading = false;
      notifyListeners();
    } else {
      refreshWishlist();
    }
  }

  Future<void> refreshWishlist() async {
    if (_authToken == null) {
      _items = [];
      notifyListeners();
      return;
    }

    _isLoading = true;
    notifyListeners();
    try {
      _items = await ApiService.fetchWishlist(_authToken!);
    } catch (_) {
      // Keep current list on transient network failure
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  bool isInWishlist(String id) {
    return _items.any((item) => item['_id']?.toString() == id);
  }

  Future<void> toggleWishlist(Map<String, dynamic> product) async {
    if (_authToken == null) return;
    final id = product['_id']?.toString() ?? '';
    if (id.isEmpty) return;

    // Optimistic UI update
    final index = _items.indexWhere((item) => item['_id']?.toString() == id);
    if (index >= 0) {
      _items.removeAt(index);
    } else {
      _items.insert(0, product);
    }
    notifyListeners();

    try {
      _items = await ApiService.toggleWishlistItem(_authToken!, id);
      notifyListeners();
    } catch (_) {
      await refreshWishlist();
    }
  }
}
