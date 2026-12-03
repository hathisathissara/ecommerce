// lib/providers/auth_provider.dart
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/api_service.dart';

class AuthProvider with ChangeNotifier {
  // Paste your Web Application Google Client ID from Google Cloud Console
  static const String _webClientId = "418156032226-koogibe8trhnj8t00bisfokst7u7gfa3.apps.googleusercontent.com";

  final GoogleSignIn _googleSignIn = GoogleSignIn(
    scopes: ['email', 'profile'],
    serverClientId: _webClientId,
  );

  String? _token;
  Map<String, dynamic>? _user;
  bool _isLoading = false;

  String? get token => _token;
  Map<String, dynamic>? get user => _user;
  bool get isLoggedIn => _token != null && _user != null;
  bool get isLoading => _isLoading;

  AuthProvider() {
    _loadSession();
  }

  // Load saved JWT token and user data from phone storage
  Future<void> _loadSession() async {
    final prefs = await SharedPreferences.getInstance();
    final savedToken = prefs.getString('lumos_token');
    final savedUser = prefs.getString('lumos_user');

    if (savedToken != null && savedUser != null) {
      _token = savedToken;
      _user = jsonDecode(savedUser);
      notifyListeners();
      // Sync latest profile fields (phone, address, etc.) from database
      await refreshUser();
    }
  }

  // Refresh user profile from backend database
  Future<void> refreshUser() async {
    if (_token == null) return;
    try {
      final freshUser = await ApiService.fetchProfile(_token!);
      if (freshUser != null) {
        await _saveSession(_token!, freshUser);
      }
    } catch (_) {
      // Keep cached session if offline
    }
  }

  Future<void> _saveSession(String token, Map<String, dynamic> user) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('lumos_token', token);
    await prefs.setString('lumos_user', jsonEncode(user));
    _token = token;
    _user = user;
    notifyListeners();
  }

  // Email & Password Login
  Future<void> login(String email, String password) async {
    _isLoading = true;
    notifyListeners();
    try {
      final data = await ApiService.loginCustomer(email: email, password: password);
      await _saveSession(data['token'], data['user']);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // Email & Password Registration
  Future<void> register(String name, String email, String password) async {
    _isLoading = true;
    notifyListeners();
    try {
      final data = await ApiService.registerCustomer(name: name, email: email, password: password);
      await _saveSession(data['token'], data['user']);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // Native Google Sign-In
  Future<bool> signInWithGoogle() async {
    _isLoading = true;
    notifyListeners();
    try {
      final GoogleSignInAccount? googleUser = await _googleSignIn.signIn();
      if (googleUser == null) {
        return false; // User cancelled sign-in
      }

      final GoogleSignInAuthentication googleAuth = await googleUser.authentication;
      final String? idToken = googleAuth.idToken;

      if (idToken == null) {
        throw Exception("Failed to obtain Google ID Token. Check serverClientId.");
      }

      final data = await ApiService.loginWithGoogle(idToken);
      await _saveSession(data['token'], data['user']);
      return true;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

// Update user profile details in state and local storage
  Future<void> updateProfile({
    required String name,
    required String phone,
    required String address,
    String city = '',
    String postalCode = '',
  }) async {
    if (_token == null) return;
    _isLoading = true;
    notifyListeners();
    try {
      final res = await ApiService.updateProfile(
        token: _token!,
        name: name,
        phone: phone,
        address: address,
        city: city,
        postalCode: postalCode,
      );
      final updatedUser = res['user'];
      await _saveSession(_token!, updatedUser);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
  
  // Logout
  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('lumos_token');
    await prefs.remove('lumos_user');
    try {
      await _googleSignIn.signOut();
    } catch (_) {}
    _token = null;
    _user = null;
    notifyListeners();
  }

}