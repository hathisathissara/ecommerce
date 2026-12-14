// src/lib/email.ts
import nodemailer from "nodemailer";
import Setting from "@/models/Setting";
import connectDB from "@/lib/db";
import { OTP_TTL_MS } from "@/lib/passwordReset";

// Creating Gmail SMTP Config
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

interface OrderItem {
  _id: string;
  name: string;
  description?: string;
  quantity: number;
  originalPrice: number;
  productDiscount: number;
  finalPrice: number;
  total: number;
  sku?: string;
  size?: string;
  color?: string;
  
  // Legacy fields
  price: number;
  discountPrice?: number;
}

interface OrderData {
  _id: string;
  orderNumber?: string;
  invoiceNumber?: string;
  createdAt: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    address: string;
  };
  items: OrderItem[];
  paymentMethod: string;
  paymentStatus?: string;
  coupon?: {
    code?: string;
    discountType?: string;
    discountValue?: number;
    discountAmount?: number;
  };
  subtotal?: number;
  totalProductDiscount?: number;
  couponDiscount?: number;
  shippingFee: number;
  tax?: number;
  grandTotal?: number;
  
  // Legacy fields
  totalAmount: number;
  couponCode?: string;
  discountAmount?: number;
}

export async function sendOrderEmail(order: OrderData) {
  await connectDB();
  const settings = await Setting.findOne();
  const storeName = settings?.storeName || "THE STORE";
  const storeNameUpper = storeName.toUpperCase();
  const contactEmail = settings?.contactEmail || "";

  const orderNumber = order.orderNumber || `#${order._id.toString().substring(18)}`;
  const invoiceNumber = order.invoiceNumber || `INV-${order._id.toString().substring(18)}`;

  const subtotal = typeof order.subtotal === "number"
    ? order.subtotal
    : order.items.reduce((sum, item) => sum + ((item.originalPrice || item.price) * item.quantity), 0);

  const totalProductDiscount = typeof order.totalProductDiscount === "number"
    ? order.totalProductDiscount
    : order.items.reduce((sum, item) => sum + ((item.productDiscount || (item.discountPrice ? (item.price - item.discountPrice) : 0)) * item.quantity), 0);

  const couponDiscount = typeof order.couponDiscount === "number"
    ? order.couponDiscount
    : (order.discountAmount || 0);

  const shippingFee = order.shippingFee || 0;
  const tax = order.tax || 0;
  const grandTotal = typeof order.grandTotal === "number"
    ? order.grandTotal
    : order.totalAmount;

  const displayCouponCode = order.coupon?.code || order.couponCode || "";

  // Formatting the list of purchased items as an HTML table
  const itemsHtml = order.items
    .map((item: OrderItem) => {
      const itemOriginalPrice = typeof item.originalPrice === "number" ? item.originalPrice : item.price;
      const itemProductDiscount = typeof item.productDiscount === "number" ? item.productDiscount : (item.discountPrice ? (item.price - item.discountPrice) : 0);
      const itemFinalPrice = typeof item.finalPrice === "number" ? item.finalPrice : (item.discountPrice || item.price);
      const itemTotal = typeof item.total === "number" ? item.total : (itemFinalPrice * item.quantity);

      const variantStr = [item.size, item.color].filter(Boolean).join(" / ");

      return `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px 10px; vertical-align: top;">
          <strong style="color: #111827; font-size: 14px;">${item.name}</strong>
          ${variantStr ? `<br/><span style="font-size: 11px; color: #4b5563; font-weight: 500;">${variantStr} &times; ${item.quantity}</span>` : `<br/><span style="font-size: 11px; color: #4b5563; font-weight: 500;">Qty &times; ${item.quantity}</span>`}
          ${item.sku ? `<br/><span style="font-size: 10px; color: #9ca3af;">SKU: ${item.sku}</span>` : ""}
          ${item.description ? `<br/><span style="font-size: 11px; color: #6b7280; line-height: 1.4; display: inline-block; margin-top: 4px;">${item.description.replace(/\n/g, "<br/>")}</span>` : ""}
        </td>
        <td style="padding: 12px 10px; text-align: center; vertical-align: top; color: #4b5563; font-weight: bold;">${item.quantity}</td>
        <td style="padding: 12px 10px; text-align: right; vertical-align: top; color: #4b5563;">
          <div style="font-weight: bold;">LKR ${itemOriginalPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
          ${itemProductDiscount > 0 ? `<div style="font-size: 11px; color: #dc2626; font-weight: 600; margin-top: 2px;">Product Discount: -LKR ${itemProductDiscount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>` : ""}
        </td>
        <td style="padding: 12px 10px; text-align: right; font-weight: bold; vertical-align: top; color: #111827;">
          LKR ${itemTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
        </td>
      </tr>
      `;
    })
    .join("");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://lumos-perfume.vercel.app";

  // A beautifully styled HTML Invoice
  const emailHtml = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 30px; border: 1px solid #e5e7eb; border-radius: 16px; color: #1f2937; background-color: #ffffff;">
      
      <div style="text-align: center; border-bottom: 2px solid #111827; padding-bottom: 20px;">
        <h1 style="margin: 0; font-size: 26px; font-weight: 900; letter-spacing: 2px; color: #111827; text-transform: uppercase;">${storeNameUpper}</h1>
        <p style="margin: 5px 0 0 0; font-size: 11px; font-weight: 600; color: #6b7280; letter-spacing: 1px; text-transform: uppercase;">Luxury Perfumes & Cosmetics</p>
      </div>
      
      <div style="padding: 25px 0;">
        <h2 style="font-size: 18px; font-weight: 800; color: #111827; margin-top: 0; text-align: center;">🎉 ORDER CONFIRMED</h2>
        <p style="font-size: 14px; color: #4b5563; line-height: 1.6;">Thank you for your purchase, <strong>${order.customer.name}</strong>!</p>
        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin-bottom: 25px;">Your order has been successfully placed. Below is your detailed invoice:</p>
        
        <div style="background-color: #f9fafb; border: 1px solid #f3f4f6; padding: 20px; border-radius: 12px; margin-bottom: 25px; font-size: 13px; line-height: 1.8; color: #374151;">
          <p style="margin: 0 0 8px 0;"><strong>INVOICE NUMBER:</strong> <span style="font-family: monospace; font-weight: bold; color: #111827;">${invoiceNumber}</span></p>
          <p style="margin: 0 0 8px 0;"><strong>ORDER NUMBER:</strong> <span style="font-family: monospace; font-weight: bold; color: #111827;">${orderNumber}</span></p>
          <p style="margin: 0 0 8px 0;"><strong>ORDER ID:</strong> <span style="font-family: monospace; color: #6b7280; font-size: 11px;">${order._id}</span></p>
          <p style="margin: 0 0 8px 0;"><strong>ORDER DATE:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
          <p style="margin: 0 0 8px 0;"><strong>PAYMENT METHOD:</strong> ${order.paymentMethod === "COD" ? "Cash on Delivery (COD) 💵" : "Bank Transfer 🏦"}</p>
          <p style="margin: 0 0 8px 0;"><strong>PAYMENT STATUS:</strong> <span style="text-transform: uppercase; font-weight: bold; color: #047857;">✓ ${order.paymentStatus || (order.paymentMethod === "COD" ? "Pending" : "Paid")}</span></p>
          <p style="margin: 0 0 8px 0;"><strong>CONTACT PHONE:</strong> ${order.customer.phone}</p>
          <p style="margin: 0;"><strong>SHIPPING ADDRESS:</strong> ${order.customer.address}</p>
        </div>

        <h3 style="font-size: 14px; font-weight: 800; color: #111827; text-transform: uppercase; border-bottom: 2px solid #e5e7eb; padding-bottom: 8px; margin-bottom: 12px; tracking-wider: 1px;">Order Summary</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 25px;">
          <thead>
            <tr style="background-color: #f9fafb; border-bottom: 1px solid #e5e7eb;">
              <th style="padding: 12px 10px; text-align: left; font-weight: 700; color: #374151;">Item</th>
              <th style="padding: 12px 10px; text-align: center; font-weight: 700; color: #374151;">Qty</th>
              <th style="padding: 12px 10px; text-align: right; font-weight: 700; color: #374151;">Unit Price</th>
              <th style="padding: 12px 10px; text-align: right; font-weight: 700; color: #374151;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="text-align: right; font-size: 13px; line-height: 1.8; color: #4b5563; border-top: 2px solid #e5e7eb; padding-top: 15px;">
          <p style="margin: 0;"><strong>Subtotal:</strong> LKR ${subtotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</p>
          ${totalProductDiscount > 0 ? `<p style="margin: 0; color: #dc2626;"><strong>Product Discount:</strong> -LKR ${totalProductDiscount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</p>` : ""}
          ${couponDiscount > 0 ? `<p style="margin: 0; color: #dc2626; font-weight: 600;"><strong>Coupon (${displayCouponCode}):</strong> -LKR ${couponDiscount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</p>` : ""}
          <p style="margin: 0;"><strong>Shipping:</strong> ${shippingFee === 0 ? "FREE" : `LKR ${shippingFee.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}</p>
          ${tax > 0 ? `<p style="margin: 0;"><strong>Tax:</strong> LKR ${tax.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</p>` : ""}
          <p style="margin: 8px 0 0 0; font-size: 16px; font-weight: 800; color: #111827; border-top: 1px solid #e5e7eb; padding-top: 8px;">TOTAL: LKR ${grandTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</p>
        </div>
      </div>

      <div style="text-align: center; margin-top: 35px; margin-bottom: 15px; border-top: 1px solid #f3f4f6; padding-top: 25px;">
        <a href="${baseUrl}/track-order?orderId=${order._id}" style="background-color: #111827; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; display: inline-block;">
          View Your Order
        </a>
      </div>

      <div style="text-align: center; padding-top: 15px; font-size: 11px; color: #9ca3af;">
        <p>Thank you for shopping with us! ❤️</p>
        <p>If you have any questions, contact our support team. ${contactEmail}</p>
        <p style="margin-top: 5px;">&copy; ${new Date().getFullYear()} ${storeNameUpper}. All rights reserved.</p>
      </div>
    </div>
  `;

  // 1. Sending the invoice to the customer
  await transporter.sendMail({
    from: `"${storeName}" <${process.env.EMAIL_USER}>`,
    to: order.customer.email,
    subject: `Order Confirmed – #${orderNumber} | ${storeNameUpper}`,
    html: emailHtml,
  });

  // 2. Sending a copy informing you (Admin) that you have received a new order
  await transporter.sendMail({
    from: `"${storeName}" <${process.env.EMAIL_USER}>`,
    to: process.env.EMAIL_USER,
    subject: `🚨 NEW ORDER RECEIVED - #${orderNumber}`,
    html: emailHtml,
  });
}

/* -------------------------------------------------------------------------- */
/*                        Password reset transactional emails                 */
/* -------------------------------------------------------------------------- */

const LUMOS_EMAIL_BRAND = "LUMOS STORE";
const STORE_TIME_ZONE = process.env.STORE_TIME_ZONE || "Asia/Colombo";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function lumosEmailShell({ title, intro, body }: { title: string; intro: string; body: string }) {
  return `
    <div style="margin:0; padding:0; background-color:#f4f4f5;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5; padding:32px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border:1px solid #e4e4e7; border-radius:20px; overflow:hidden; font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
              <tr>
                <td style="background-color:#0a0a0a; padding:32px 40px; text-align:center;">
                  <div style="display:inline-block; width:44px; height:44px; line-height:44px; border-radius:12px; background-color:#ffffff; color:#0a0a0a; font-size:20px; font-weight:900; letter-spacing:-1px; text-align:center;">L</div>
                  <div style="margin-top:12px; font-size:16px; font-weight:900; letter-spacing:6px; color:#ffffff; text-transform:uppercase;">${LUMOS_EMAIL_BRAND}</div>
                  <div style="margin-top:6px; font-size:9px; font-weight:600; letter-spacing:4px; color:#a1a1aa; text-transform:uppercase;">The Store</div>
                </td>
              </tr>
              <tr>
                <td style="padding:40px;">
                  <h1 style="margin:0 0 12px 0; font-size:24px; line-height:1.25; font-weight:900; letter-spacing:-0.5px; color:#0a0a0a;">${title}</h1>
                  <p style="margin:0; font-size:14px; line-height:1.7; color:#52525b;">${intro}</p>
                  ${body}
                </td>
              </tr>
              <tr>
                <td style="padding:0 40px 36px 40px;">
                  <div style="border-top:1px solid #e4e4e7; padding-top:20px; font-size:11px; line-height:1.7; color:#a1a1aa; text-align:center;">
                    <p style="margin:0;">This is an automated security message from Lumos Store.</p>
                    <p style="margin:4px 0 0 0;">&copy; ${new Date().getFullYear()} Lumos Store. All rights reserved.</p>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;
}

async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();

  // Prefer Resend when it is configured; otherwise fall back to the existing
  // Gmail SMTP provider used by order emails.
  if (resendApiKey) {
    const from = process.env.RESEND_FROM_EMAIL?.trim();
    if (!from) {
      // Sending from Resend's shared test domain only delivers to the account
      // owner and is not authenticated for the store's brand, so fail loudly.
      throw new Error(
        "RESEND_FROM_EMAIL must be set to a verified sending address when RESEND_API_KEY is configured.",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        ...(text ? { text } : {}),
        ...(replyTo ? { reply_to: [replyTo] } : {}),
      }),
    });

    if (!response.ok) {
      // Never log the response body: it is untrusted and not needed.
      throw new Error(`Resend email delivery failed with status ${response.status}.`);
    }
    return;
  }

  const smtpUser = process.env.EMAIL_USER;
  if (!smtpUser) {
    throw new Error("No email provider is configured. Set RESEND_API_KEY or EMAIL_USER/EMAIL_PASS.");
  }

  await transporter.sendMail({
    from: `"Lumos Store" <${smtpUser}>`,
    to,
    subject,
    html,
    ...(text ? { text } : {}),
    ...(replyTo ? { replyTo } : {}),
  });
}

/**
 * Human-readable description of the exact expiry instant stored with the OTP.
 * The relative part is derived from the timestamp (not a hard-coded duration),
 * so the email always matches the backend's OTP_TTL_MS configuration.
 */
function formatOtpExpiry(expiresAt: Date): string {
  const minutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 60000));
  const minuteLabel = minutes === 1 ? "minute" : "minutes";

  let localTime: string;
  try {
    localTime = new Intl.DateTimeFormat("en-US", {
      timeZone: STORE_TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(expiresAt);
  } catch {
    localTime = `${expiresAt.toISOString().slice(11, 16)} UTC`;
  }

  return `in ${minutes} ${minuteLabel} (at ${localTime})`;
}

export async function sendPasswordResetOtpEmail({
  to,
  name,
  otp,
  expiresAt = new Date(Date.now() + OTP_TTL_MS),
}: {
  to: string;
  name?: string;
  otp: string;
  /** Exact expiry instant already persisted for this OTP. */
  expiresAt?: Date;
}) {
  const displayName = name?.trim() || "there";
  const safeName = escapeHtml(displayName);
  const safeOtp = escapeHtml(otp);
  const expiryText = formatOtpExpiry(expiresAt);

  const html = lumosEmailShell({
    title: "Reset your password",
    intro: `Hi ${safeName}, we received a request to reset the password for your Lumos Store account.`,
    body: `
      <div style="margin:28px 0 0 0; padding:28px 20px; background-color:#0a0a0a; border-radius:16px; text-align:center;">
        <div style="font-size:10px; font-weight:700; letter-spacing:3px; color:#a1a1aa; text-transform:uppercase;">Verification code</div>
        <div style="margin-top:14px; font-family:'Courier New', Courier, monospace; font-size:42px; line-height:1.1; font-weight:800; letter-spacing:10px; text-indent:10px; color:#ffffff; white-space:nowrap;">${safeOtp}</div>
      </div>
      <p style="margin:22px 0 0 0; font-size:15px; line-height:1.7; color:#3f3f46;">
        Use this verification code to reset your Lumos Store password.
      </p>
      <p style="margin:8px 0 0 0; font-size:13px; line-height:1.7; color:#71717a;">
        This code expires ${expiryText} and can be used only once.
      </p>
      <div style="margin-top:24px; padding:16px 18px; background-color:#fafafa; border:1px solid #e4e4e7; border-left:3px solid #0a0a0a; border-radius:10px;">
        <p style="margin:0; font-size:12px; line-height:1.7; color:#3f3f46;">
          <strong style="color:#0a0a0a;">If you did not request this password reset, please ignore this email.</strong>
          Your password will not change.
        </p>
      </div>
      <p style="margin:20px 0 0 0; font-size:12px; line-height:1.7; color:#71717a;">
        For your security, never share this code with anyone. Lumos Store will never ask you for your verification code or password.
      </p>
    `,
  });

  const text = [
    LUMOS_EMAIL_BRAND,
    "Reset your password",
    "",
    `Hi ${displayName}, we received a request to reset the password for your Lumos Store account.`,
    "",
    "Verification code",
    "",
    otp,
    "",
    "Use this verification code to reset your Lumos Store password.",
    "",
    `This code expires ${expiryText} and can be used only once.`,
    "",
    "If you did not request this password reset, please ignore this email.",
    "Your password will not change.",
    "",
    "For your security, never share this code with anyone. Lumos Store will never ask you for your verification code or password.",
    "",
    "This is an automated security message from Lumos Store.",
    `\u00A9 ${new Date().getFullYear()} Lumos Store. All rights reserved.`,
  ].join("\n");

  await sendTransactionalEmail({
    to,
    subject: "Your Lumos Store Password Reset Verification Code",
    html,
    text,
  });
}

export async function sendPasswordResetUnavailableEmail({
  to,
  name,
}: {
  to: string;
  name?: string;
}) {
  const safeName = name?.trim() ? escapeHtml(name.trim()) : "there";

  const html = lumosEmailShell({
    title: "Password reset unavailable",
    intro: `Hi ${safeName}, someone requested a password reset for this email address.`,
    body: `
      <p style="margin:20px 0 0 0; font-size:14px; line-height:1.7; color:#52525b;">
        This Lumos Store account was created with Google Sign-In and does not have a
        password to reset. Please continue signing in with the
        <strong style="color:#0a0a0a;">Continue with Google</strong> button.
      </p>
      <div style="margin-top:20px; padding:16px 18px; background-color:#fafafa; border:1px solid #e4e4e7; border-left:3px solid #0a0a0a; border-radius:10px;">
        <p style="margin:0; font-size:12px; line-height:1.7; color:#3f3f46;">
          <strong style="color:#0a0a0a;">Were you expecting a reset code?</strong>
          Your account credentials have not changed. If you need help adding a password
          to this account, contact Lumos Store support.
        </p>
      </div>
    `,
  });

  await sendTransactionalEmail({
    to,
    subject: "Your Lumos Store account uses Google Sign-In",
    html,
  });
}