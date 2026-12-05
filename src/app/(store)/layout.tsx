import type { ReactNode } from "react";
import connectDB from "@/lib/db";
import Brand from "@/models/Brand";
import Category from "@/models/Category";
import Setting from "@/models/Setting";
import CartDrawer from "@/components/CartDrawer";
import StoreFooter from "@/components/StoreFooter";
import StoreHeader from "@/components/StoreHeader";
import StorefrontProviders from "@/components/StorefrontProviders";
import WhatsAppButton from "@/components/WhatsAppButton";
import type { StoreBrand, StoreCategory, StoreSettings } from "@/types/storefront";

export const revalidate = 60;

const defaultSettings: StoreSettings = {
  storeName: "The Store",
  logo: "",
  contactEmail: "",
  contactPhone: "",
  whatsappNumber: "",
  contactAddress: "",
  deliveryCharge: 350,
  freeDeliveryThreshold: 5000,
};

async function getStorefrontData(): Promise<{
  settings: StoreSettings;
  categories: StoreCategory[];
  brands: StoreBrand[];
}> {
  await connectDB();
  const [settingsDocument, categoryDocuments, brandDocuments] = await Promise.all([
    Setting.findOne().lean(),
    Category.find({ isActive: true }).select("name slug image").sort({ name: 1 }).lean(),
    Brand.find().select("name slug image").sort({ name: 1 }).lean(),
  ]);

  const settings: StoreSettings = {
    storeName: settingsDocument?.storeName || defaultSettings.storeName,
    logo: settingsDocument?.logo || "",
    contactEmail: settingsDocument?.contactEmail || "",
    contactPhone: settingsDocument?.contactPhone || "",
    whatsappNumber: settingsDocument?.whatsappNumber || "",
    contactAddress: settingsDocument?.contactAddress || "",
    deliveryCharge: settingsDocument?.deliveryCharge ?? defaultSettings.deliveryCharge,
    freeDeliveryThreshold:
      settingsDocument?.freeDeliveryThreshold ?? defaultSettings.freeDeliveryThreshold,
    instagramUrl: settingsDocument?.instagramUrl || "",
    facebookUrl: settingsDocument?.facebookUrl || "",
  };
  const categories: StoreCategory[] = categoryDocuments.map((category) => ({
    _id: category._id.toString(),
    name: category.name,
    slug: category.slug,
    image: category.image,
  }));
  const brands: StoreBrand[] = brandDocuments.map((brand) => ({
    _id: brand._id.toString(),
    name: brand.name,
    slug: brand.slug,
    image: brand.image,
  }));

  return { settings, categories, brands };
}

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const { settings, categories, brands } = await getStorefrontData();

  return (
    <StorefrontProviders>
      <div className="flex min-h-screen flex-col bg-white text-neutral-900 antialiased">
        <StoreHeader settings={settings} categories={categories} brands={brands} />
        <main className="min-w-0 flex-1">{children}</main>
        <div className="print:hidden">
          <CartDrawer settings={settings} />
          <WhatsAppButton whatsappNumber={settings.whatsappNumber} />
        </div>
        <StoreFooter settings={settings} />
      </div>
    </StorefrontProviders>
  );
}
