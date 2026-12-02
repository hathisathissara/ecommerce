// lib/providers/cart_provider.dart
import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

class CartItem {
  final String id;
  final String name;
  final double price;
  final double? discountPrice;
  final String image;
  int quantity;

  CartItem({
    required this.id,
    required this.name,
    required this.price,
    this.discountPrice,
    required this.image,
    this.quantity = 1,
  });

  Map<String, dynamic> toJson() => {
    '_id': id,
    'name': name,
    'price': price,
    'discountPrice': discountPrice,
    'image': image,
    'quantity': quantity,
  };

  factory CartItem.fromJson(Map<String, dynamic> json) => CartItem(
    id: json['_id'],
    name: json['name'],
    price: (json['price'] as num).toDouble(),
    discountPrice: json['discountPrice'] != null
        ? (json['discountPrice'] as num).toDouble()
        : null,
    image: json['image'],
    quantity: json['quantity'],
  );
}

class CartProvider with ChangeNotifier {
  List<CartItem> _items = [];

  List<CartItem> get items => _items;

  int get cartCount => _items.fold(0, (sum, item) => sum + item.quantity);

  double get cartTotal => _items.fold(
        0.0,
        (sum, item) => sum + ((item.discountPrice ?? item.price) * item.quantity),
      );

  CartProvider() {
    loadCart();
  }

  // Load saved cart items from local phone storage
  Future<void> loadCart() async {
    final prefs = await SharedPreferences.getInstance();
    final String? cartString = prefs.getString('lumos_cart');
    if (cartString != null) {
      final List<dynamic> decoded = jsonDecode(cartString);
      _items = decoded.map((item) => CartItem.fromJson(item)).toList();
      notifyListeners();
    }
  }

  // Save cart items to local phone storage
  Future<void> _saveCart() async {
    final prefs = await SharedPreferences.getInstance();
    final String encoded = jsonEncode(_items.map((e) => e.toJson()).toList());
    await prefs.setString('lumos_cart', encoded);
  }

  void addToCart(CartItem newItem, {int quantity = 1}) {
    final index = _items.indexWhere((item) => item.id == newItem.id);
    if (index >= 0) {
      _items[index].quantity += quantity;
    } else {
      newItem.quantity = quantity;
      _items.add(newItem);
    }
    _saveCart();
    notifyListeners();
  }

  void updateQuantity(String id, int newQty) {
    if (newQty <= 0) {
      removeFromCart(id);
      return;
    }
    final index = _items.indexWhere((item) => item.id == id);
    if (index >= 0) {
      _items[index].quantity = newQty;
      _saveCart();
      notifyListeners();
    }
  }

  void removeFromCart(String id) {
    _items.removeWhere((item) => item.id == id);
    _saveCart();
    notifyListeners();
  }

  void clearCart() {
    _items.clear();
    _saveCart();
    notifyListeners();
  }
}