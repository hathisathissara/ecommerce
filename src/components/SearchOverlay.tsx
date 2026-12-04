"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Search, X } from "lucide-react";

interface SearchProduct {
  _id: string;
  name: string;
  slug: string;
  price: number;
  discountPrice?: number;
  images: string[];
}

interface SearchCategory {
  _id: string;
  name: string;
  slug: string;
}

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchOverlay({ isOpen, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<SearchProduct[]>([]);
  const [categories, setCategories] = useState<SearchCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const router = useRouter();

  const handleClose = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    requestRef.current?.abort();
    setQuery("");
    setProducts([]);
    setCategories([]);
    setError("");
    setLoading(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, handleClose]);

  useEffect(
    () => () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      requestRef.current?.abort();
    },
    []
  );

  const fetchResults = async (searchQuery: string) => {
    const trimmedQuery = searchQuery.trim();
    if (!trimmedQuery) {
      requestRef.current?.abort();
      setProducts([]);
      setCategories([]);
      setError("");
      setLoading(false);
      return;
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/products/search?q=${encodeURIComponent(trimmedQuery)}`,
        { signal: controller.signal }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Search failed.");
      if (controller.signal.aborted) return;
      setProducts(Array.isArray(data.products) ? data.products : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch {
      if (controller.signal.aborted) return;
      setProducts([]);
      setCategories([]);
      setError("Search is temporarily unavailable. Please try again.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const handleInputChange = (value: string) => {
    setQuery(value);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    requestRef.current?.abort();
    setLoading(false);
    setError("");
    debounceTimer.current = setTimeout(() => {
      void fetchResults(value);
    }, 260);
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) return;
    router.push(`/products?search=${encodeURIComponent(query.trim())}`);
    handleClose();
  };

  if (!isOpen) return null;

  const hasResults = products.length > 0 || categories.length > 0;
  const showResults = query.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-neutral-950/35 px-3 pt-[max(5vh,24px)] backdrop-blur-sm sm:px-6 sm:pt-[9vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search products"
    >
      <button
        type="button"
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={handleClose}
        aria-label="Close search"
      />
      <section className="relative z-10 w-full max-w-3xl overflow-hidden rounded-2xl border border-white/60 bg-white/95 shadow-[0_24px_80px_rgba(0,0,0,0.2)] backdrop-blur-2xl">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 p-3 sm:p-4">
          <Search size={19} className="ml-2 shrink-0 text-neutral-500" aria-hidden="true" />
          <label htmlFor="search-overlay-input" className="sr-only">
            Search products by name
          </label>
          <input
            id="search-overlay-input"
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => handleInputChange(event.target.value)}
            placeholder="Search products by name…"
            className="h-11 min-w-0 flex-1 border-0 bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 focus:ring-0"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleInputChange("")}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
          <button
            type="submit"
            disabled={!query.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-neutral-950 px-3 text-[10px] font-bold text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4"
          >
            <span className="hidden sm:inline">Search</span>
            <ArrowRight size={14} />
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950"
            aria-label="Close search"
          >
            <X size={18} />
          </button>
        </form>

        <div className="border-t border-neutral-100">
          {!showResults ? (
            <div className="px-6 py-10 text-center sm:py-12">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                Product discovery
              </p>
              <p className="mt-2 text-sm font-semibold text-neutral-700">
                What are you looking for?
              </p>
            </div>
          ) : (
            <div className="max-h-[min(68vh,620px)] overflow-y-auto p-4 sm:p-6">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs font-medium text-neutral-500">
                  <LoaderCircle size={16} className="animate-spin" />
                  Finding products
                </div>
              ) : error ? (
                <p className="py-10 text-center text-xs text-neutral-600" role="alert">
                  {error}
                </p>
              ) : hasResults ? (
                <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
                  {categories.length > 0 && (
                    <section className="sm:border-r sm:border-neutral-100 sm:pr-5">
                      <h2 className="mb-2 text-[9px] font-bold uppercase tracking-[0.17em] text-neutral-400">
                        Categories
                      </h2>
                      <div className="space-y-1">
                        {categories.map((category) => (
                          <Link
                            key={category._id}
                            href={`/products?category=${encodeURIComponent(category.slug)}`}
                            onClick={handleClose}
                            className="flex min-h-10 items-center justify-between rounded-lg px-3 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                          >
                            {category.name}
                            <ArrowRight size={13} className="text-neutral-300" />
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}
                  {products.length > 0 && (
                    <section>
                      <h2 className="mb-2 text-[9px] font-bold uppercase tracking-[0.17em] text-neutral-400">
                        Products
                      </h2>
                      <div className="space-y-1">
                        {products.map((product) => (
                          <Link
                            key={product._id}
                            href={`/products/${product.slug}`}
                            onClick={handleClose}
                            className="group flex items-center gap-3 rounded-xl p-2 transition hover:bg-neutral-50"
                          >
                            <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-neutral-100 bg-neutral-50">
                              {product.images?.[0] ? (
                                <Image
                                  src={product.images[0]}
                                  alt={product.name}
                                  fill
                                  unoptimized
                                  sizes="48px"
                                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <span className="text-[9px] font-bold text-neutral-300">
                                  No image
                                </span>
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[11px] font-semibold text-neutral-800 group-hover:text-black">
                                {product.name}
                              </span>
                              <span className="mt-1 flex items-center gap-2">
                                {product.discountPrice ? (
                                  <>
                                    <span className="text-[9px] text-neutral-400 line-through">
                                      LKR {product.price.toLocaleString()}
                                    </span>
                                    <span className="text-[10px] font-black text-neutral-950">
                                      LKR {product.discountPrice.toLocaleString()}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[10px] font-black text-neutral-950">
                                    LKR {product.price.toLocaleString()}
                                  </span>
                                )}
                              </span>
                            </span>
                            <ArrowRight
                              size={14}
                              className="mr-1 shrink-0 text-neutral-300 transition group-hover:translate-x-0.5 group-hover:text-neutral-700"
                            />
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-neutral-500">
                  No results found for <span className="font-semibold text-neutral-800">&quot;{query}&quot;</span>
                </p>
              )}

              <Link
                href={`/products?search=${encodeURIComponent(query.trim())}`}
                onClick={handleClose}
                className="mt-4 flex min-h-11 items-center justify-between border-t border-neutral-100 px-2 pt-3 text-[10px] font-bold text-neutral-600 transition hover:text-neutral-950"
              >
                View all results for &quot;{query}&quot;
                <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
