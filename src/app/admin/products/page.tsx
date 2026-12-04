// src/app/admin/products/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface CatalogOption {
  _id: string;
  name: string;
}

interface ProductType {
  _id: string;
  name: string;
  sku?: string;
  shortDescription?: string;
  description: string;
  category: { _id: string; name: string };
  subCategory?: string;
  brand?: { _id: string; name: string };
  tags: string[];
  price: number;
  discountValue: number;
  discountType: "Percentage" | "Fixed";
  discountPrice?: number;
  tax?: number;
  stock: number;
  lowStockAlert: number;
  stockStatus: string;
  barcode?: string;
  trackInventory: boolean;
  variants: Array<{ size?: string; color?: string; price: number; discountValue?: number; discountType?: string; discountPrice?: number; stock: number; sku?: string }>;
  images: string[];
  isGiftItem: boolean;
}

export default function AdminProducts() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductType[]>([]);
  // Pagination & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categories, setCategories] = useState<CatalogOption[]>([]);
  const [brands, setBrands] = useState<CatalogOption[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const limit = 10;
  
  // Loading indicator for fetching
  const [fetchLoading, setFetchLoading] = useState(true);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1); // Reset page on new search
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  useEffect(() => {
    const loadCatalogOptions = async () => {
      try {
        const [categoryResponse, brandResponse] = await Promise.all([
          fetch("/api/admin/categories"),
          fetch("/api/admin/brands"),
        ]);
        if (!categoryResponse.ok || !brandResponse.ok) {
          throw new Error("Could not load catalog filter options.");
        }
        const [categoryData, brandData] = await Promise.all([
          categoryResponse.json(),
          brandResponse.json(),
        ]);
        setCategories(categoryData);
        setBrands(brandData);
      } catch (loadError) {
        setFilterError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load catalog filter options."
        );
      }
    };
    void loadCatalogOptions();
  }, []);

  const fetchData = async (
    page: number,
    search: string,
    category: string,
    brand: string,
    stock: string,
    sort: string
  ) => {
    setFetchLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
        category,
        brand,
        stock,
        sort,
      });
      const prodRes = await fetch(`/api/admin/products?${params}`);
      const data = await prodRes.json();
      if (!prodRes.ok) {
        throw new Error(data.error || "Failed to fetch products.");
      }
      setProducts(data.products || []);
      setTotalProducts(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Failed to fetch products."
      );
    } finally {
      setFetchLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchData(
        currentPage,
        debouncedSearch,
        categoryFilter,
        brandFilter,
        stockFilter,
        sortOrder
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [currentPage, debouncedSearch, categoryFilter, brandFilter, stockFilter, sortOrder]);


  const handleDeleteClick = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      const res = await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete product.");
      }
      void fetchData(
        currentPage,
        debouncedSearch,
        categoryFilter,
        brandFilter,
        stockFilter,
        sortOrder
      );
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Failed to delete product."
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 min-h-screen">
      
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <p className="text-xs sm:text-sm text-gray-500">Configure products, pricing, variants, and stock inventory.</p>
        </div>
        
        {/* Add New Product Button */}
        <button
          onClick={() => router.push("/admin/products/new")}
          className="bg-black text-white px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition duration-200 shadow-sm flex items-center gap-2"
        >
          <span>Add New Product</span> <span className="text-sm">➕</span>
        </button>
      </div>



      {fetchLoading ? (
        <div className="min-h-[50vh] flex items-center justify-center">
          <p className="text-sm font-medium text-gray-400 animate-pulse">Loading products...</p>
        </div>
      ) : (
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 pb-5 xl:flex-row xl:items-center">
          <div>
            <h2 className="text-base sm:text-lg font-black text-gray-900">Products Inventory ({totalProducts})</h2>
            <p className="text-xs text-gray-400 mt-1">Review catalog items, prices, and stock statuses.</p>
          </div>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search name, category, brand, or SKU"
            aria-label="Search products"
            className="w-full rounded-xl border bg-white px-4 py-2.5 text-xs text-gray-900 outline-none focus:ring-1 focus:ring-gray-900 xl:w-72"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <select
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter products by category"
            className="rounded-xl border bg-white px-3 py-2.5 text-xs text-gray-700"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>{category.name}</option>
            ))}
          </select>
          <select
            value={brandFilter}
            onChange={(event) => {
              setBrandFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter products by brand"
            className="rounded-xl border bg-white px-3 py-2.5 text-xs text-gray-700"
          >
            <option value="">All brands</option>
            {brands.map((brand) => (
              <option key={brand._id} value={brand._id}>{brand.name}</option>
            ))}
          </select>
          <select
            value={stockFilter}
            onChange={(event) => {
              setStockFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter products by stock status"
            className="rounded-xl border bg-white px-3 py-2.5 text-xs text-gray-700"
          >
            <option value="all">All stock levels</option>
            <option value="available">Available</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
          <select
            value={sortOrder}
            onChange={(event) => {
              setSortOrder(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Sort products"
            className="rounded-xl border bg-white px-3 py-2.5 text-xs text-gray-700"
          >
            <option value="newest">Newest first</option>
            <option value="name">Name A–Z</option>
            <option value="price-asc">Price low to high</option>
            <option value="price-desc">Price high to low</option>
          </select>
        </div>

        {(error || filterError) && (
          <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700" role="alert">
            {error || filterError}
          </div>
        )}

        {products.length === 0 ? (
          <p className="text-gray-500 text-center py-10 text-xs italic">No matching products found.</p>
        ) : (
          <div className="overflow-x-auto border border-gray-100 rounded-2xl">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-400 font-bold uppercase tracking-widest text-[10px]">
                  <th className="p-3.5">Image</th>
                  <th className="p-3.5">Product Info</th>
                  <th className="p-3.5">Price</th>
                  {/* table head dynamic update */}
                  <th className="p-3.5">Stock & Variants</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((prod) => (
                  <tr key={prod._id} className="hover:bg-gray-50/50 transition">
                    <td className="p-3.5">
                      <div className="w-10 h-10 rounded-lg overflow-hidden border relative bg-gray-50 flex-shrink-0">
                        <Image src={prod.images[0]} alt="" fill unoptimized className="object-cover" />
                      </div>
                    </td>
                    <td className="p-3.5 space-y-1">
                      <p className="font-bold text-gray-900">{prod.name}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-block text-[9px] bg-gray-50 text-gray-400 px-1.5 py-0.5 rounded font-bold uppercase">{prod.category?.name}</span>
                        {/* Brand Badge display - No Brand fallback added */}
                        <span className="inline-block text-[9px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold uppercase">
                          {prod.brand?.name || "No Brand"}
                        </span>
                        {prod.sku && (
                          <span className="inline-block text-[9px] bg-gray-900/5 text-gray-600 px-1.5 py-0.5 rounded font-mono font-bold">
                            SKU: {prod.sku}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3.5 font-bold text-gray-900">LKR {(prod.discountPrice || prod.price).toLocaleString()}</td>
                    
                    {/* ⚡ Bar showing Live Stock Alert Badges ⚡ */}
                    <td className="p-3.5 text-xs text-gray-500 space-y-1.5">
                      {prod.variants && prod.variants.length > 0 ? (
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                          {prod.variants.map((v, i) => {
                            const isOut = v.stock <= 0;
                            const isLow = v.stock <= (prod.lowStockAlert || 5);
                            return (
                              <div key={i} className="border-b border-gray-100 pb-2 last:border-0 last:pb-0 space-y-1">
                                <p className="font-bold text-gray-700">• {v.size || "N/A"} / {v.color || "N/A"}:</p>
                                <div className="pl-3 space-y-1">
                                  {isOut ? (
                                    <span className="inline-flex items-center gap-1 text-[9px] bg-red-50 text-red-600 px-2 py-0.5 rounded-full font-extrabold uppercase">
                                      🚨 Out of Stock
                                    </span>
                                  ) : isLow ? (
                                    <span className="inline-flex items-center gap-1 text-[9px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-extrabold uppercase animate-pulse">
                                      ⚠️ Low Stock ({v.stock} left)
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[9px] bg-green-50 text-green-700 px-2 py-0.5 rounded-full font-bold uppercase">
                                      🟢 {v.stock} left
                                    </span>
                                  )}
                                  {v.sku && <p className="text-[9px] text-gray-400 font-mono">SKU: {v.sku}</p>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {prod.stock <= 0 ? (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-red-50 text-red-600 px-2 py-1 rounded-full font-extrabold uppercase tracking-wide">
                              🚨 OUT OF STOCK
                            </span>
                          ) : prod.stock <= (prod.lowStockAlert || 5) ? (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-700 px-2 py-1 rounded-full font-extrabold uppercase tracking-wide animate-pulse">
                              ⚠️ Low Stock ({prod.stock} left)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-green-50 text-green-700 px-2 py-1 rounded-full font-bold uppercase tracking-wide">
                              🟢 In Stock ({prod.stock} left)
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="p-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button onClick={() => router.push(`/admin/products/${prod._id}/edit`)} className="bg-gray-50 hover:bg-gray-900 hover:text-white border px-2.5 py-1.5 rounded-lg text-xs font-bold transition">Edit</button>
                        <button onClick={() => handleDeleteClick(prod._id)} className="bg-red-50 hover:bg-red-500 hover:text-white border text-red-600 px-2.5 py-1.5 rounded-lg text-xs font-bold transition">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-500 font-medium">
              Showing page <span className="font-bold text-gray-900">{currentPage}</span> of <span className="font-bold text-gray-900">{totalPages}</span>
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-bold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-bold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      )}

    </div>
  );
}