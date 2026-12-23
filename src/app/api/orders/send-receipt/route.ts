import nodemailer from "nodemailer";
import { NextResponse } from "next/server";
import { backend } from "@/app/api/razorpay/server";

function escapeHtml(value: string): string {
  return value.replace(/[<>&"']/g, (ch) => {
    switch (ch) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return ch;
    }
  });
}

function formatInr(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function POST(req: Request) {
  let claimedOrderId: string | null = null;
  const db = backend();

  try {
    const jwt = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!jwt) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const {
      data: { user },
    } = await db.auth.getUser(jwt);
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const orderId = typeof body?.orderId === "string" ? body.orderId : "";
    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const { data: order } = await db
      .from("orders")
      .select(
        "id,restaurant_id,customer_id,table_number,subtotal,discount,tax,grand_total,kitchen_stage,payment_status,payment_method,created_at,receipt_sent_at",
      )
      .eq("id", orderId)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Verify caller is verified staff for this restaurant
    const { data: staffRow } = await db
      .from("restaurant_users")
      .select("role,tt_verified")
      .eq("restaurant_id", order.restaurant_id)
      .eq("user_id", user.id)
      .eq("tt_verified", true)
      .in("role", ["restaurant_admin", "manager", "kitchen_staff"])
      .maybeSingle();

    if (!staffRow) {
      return NextResponse.json({ error: "Staff authorization required" }, { status: 403 });
    }

    if (order.kitchen_stage !== "served") {
      return NextResponse.json({ skipped: true, reason: "order_not_served" });
    }

    // Atomic claim so duplicate receipt emails can NEVER be sent
    const { data: claimed } = await db
      .from("orders")
      .update({ receipt_sent_at: new Date().toISOString() })
      .eq("id", order.id)
      .eq("kitchen_stage", "served")
      .is("receipt_sent_at", null)
      .select("id")
      .maybeSingle();

    if (!claimed) {
      return NextResponse.json({ skipped: true, reason: "already_sent" });
    }
    claimedOrderId = claimed.id;

    const [{ data: items }, { data: restaurant }, { data: customer }, { data: payment }] =
      await Promise.all([
        db
          .from("order_items")
          .select("item_title,quantity,unit_price,options_price,line_total,selected_options")
          .eq("order_id", order.id),
        db
          .from("restaurants")
          .select("name,address,tagline")
          .eq("id", order.restaurant_id)
          .maybeSingle(),
        order.customer_id
          ? db
              .from("customer_profiles")
              .select("name,email")
              .eq("id", order.customer_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        db
          .from("payments")
          .select("status,payment_method,utr,vpa,provider_payment_id,provider_order_id,captured_at,metadata")
          .eq("order_id", order.id)
          .maybeSingle(),
      ]);

    const toEmail = customer?.email?.trim();
    if (!toEmail || !toEmail.includes("@")) {
      return NextResponse.json({ skipped: true, reason: "no_customer_email" });
    }

    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS;
    const from = (process.env.SMTP_FROM || smtpUser || "").trim();
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true"
        : port === 465;

    if (!host || !smtpUser || !smtpPass) {
      await db.from("orders").update({ receipt_sent_at: null }).eq("id", claimedOrderId);
      return NextResponse.json({ skipped: true, reason: "smtp_not_configured" });
    }

    const shortCode = order.id.slice(0, 8).toUpperCase();
    const restName = restaurant?.name || "TableTalk Dining";
    const restAddress = restaurant?.address || "";
    const custName = customer?.name || "Valued Guest";
    const meta = (payment?.metadata as Record<string, any>) || {};
    const utr = payment?.utr || meta.utr || meta.acquirer_data?.rrn || null;
    const vpa = payment?.vpa || meta.vpa || null;
    const paidAtRaw = payment?.captured_at || order.created_at;
    const paidAt = new Date(paidAtRaw).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });

    const itemRowsHtml = (items || [])
      .map((item: any) => {
        const opts = Array.isArray(item.selected_options) && item.selected_options.length
          ? `<div style="font-size:12px;color:#616161;margin-top:2px;">${escapeHtml(item.selected_options.join(", "))}</div>`
          : "";
        return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #EAEAEA;">
              <div style="font-weight:600;color:#212121;">${escapeHtml(item.item_title)}</div>
              ${opts}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #EAEAEA;text-align:center;color:#616161;">×${item.quantity}</td>
            <td style="padding:10px 0;border-bottom:1px solid #EAEAEA;text-align:right;font-weight:600;color:#212121;">${formatInr(Number(item.line_total || 0))}</td>
          </tr>`;
      })
      .join("");

    const itemRowsText = (items || [])
      .map(
        (item: any) =>
          `- ${item.item_title} x${item.quantity}: ${formatInr(Number(item.line_total || 0))}`,
      )
      .join("\n");

    const html = `
      <div style="margin:0;padding:24px 12px;background:#FFF8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#212121;">
        <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #EAEAEA;box-shadow:0 8px 30px rgba(0,0,0,0.06);">
          <div style="background:linear-gradient(135deg,#E53935,#C62828);padding:28px 24px;color:#FFFFFF;text-align:center;">
            <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,0.18);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">
              Order Served · Official Receipt
            </div>
            <h1 style="margin:12px 0 4px;font-size:24px;font-weight:800;">${escapeHtml(restName)}</h1>
            ${restAddress ? `<p style="margin:0;font-size:12px;opacity:0.88;">${escapeHtml(restAddress)}</p>` : ""}
          </div>

          <div style="padding:24px;">
            <p style="margin:0 0 8px;font-size:16px;font-weight:700;">Hi ${escapeHtml(custName)},</p>
            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#616161;">
              Your order has been freshly prepared and delivered to <strong>Table ${escapeHtml(order.table_number)}</strong>. Thank you for dining with us — we hope you enjoy every bite!
            </p>

            <div style="background:#FFF8F0;border-radius:16px;padding:14px 16px;margin-bottom:20px;font-size:13px;">
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="color:#616161;padding:3px 0;">Order ID</td>
                  <td style="text-align:right;font-weight:700;">#${shortCode}</td>
                </tr>
                <tr>
                  <td style="color:#616161;padding:3px 0;">Table</td>
                  <td style="text-align:right;font-weight:700;">Table ${escapeHtml(order.table_number)}</td>
                </tr>
                <tr>
                  <td style="color:#616161;padding:3px 0;">Status</td>
                  <td style="text-align:right;font-weight:700;color:#43A047;">Served</td>
                </tr>
              </table>
            </div>

            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <thead>
                <tr style="border-bottom:2px solid #EAEAEA;text-align:left;font-size:11px;text-transform:uppercase;color:#616161;">
                  <th style="padding:0 0 8px;">Item</th>
                  <th style="padding:0 8px 8px;text-align:center;">Qty</th>
                  <th style="padding:0 0 8px;text-align:right;">Amount</th>
                </tr>
              </thead>
              <tbody>${itemRowsHtml}</tbody>
            </table>

            <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:13px;">
              <tr>
                <td style="padding:4px 0;color:#616161;">Subtotal</td>
                <td style="padding:4px 0;text-align:right;font-weight:600;">${formatInr(Number(order.subtotal || 0))}</td>
              </tr>
              ${
                Number(order.discount || 0) > 0
                  ? `<tr><td style="padding:4px 0;color:#43A047;">Discount</td><td style="padding:4px 0;text-align:right;color:#43A047;font-weight:600;">-${formatInr(Number(order.discount))}</td></tr>`
                  : ""
              }
              <tr>
                <td style="padding:4px 0;color:#616161;">Taxes &amp; GST</td>
                <td style="padding:4px 0;text-align:right;font-weight:600;">${formatInr(Number(order.tax || 0))}</td>
              </tr>
              <tr>
                <td style="padding:10px 0 0;border-top:2px solid #EAEAEA;font-size:16px;font-weight:800;">Grand Total</td>
                <td style="padding:10px 0 0;border-top:2px solid #EAEAEA;text-align:right;font-size:18px;font-weight:800;color:#E53935;">${formatInr(Number(order.grand_total || 0))}</td>
              </tr>
            </table>

            <div style="margin-top:20px;background:#F8F3EA;border-radius:16px;padding:14px 16px;font-size:12px;">
              <div style="font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#616161;margin-bottom:8px;">Payment Details</div>
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="color:#616161;padding:3px 0;">Status</td>
                  <td style="text-align:right;font-weight:700;color:#43A047;text-transform:uppercase;">${escapeHtml(order.payment_status)}</td>
                </tr>
                <tr>
                  <td style="color:#616161;padding:3px 0;">Method</td>
                  <td style="text-align:right;font-weight:600;text-transform:uppercase;">${escapeHtml(payment?.payment_method || order.payment_method || "UPI")}</td>
                </tr>
                <tr>
                  <td style="color:#616161;padding:3px 0;">Paid At</td>
                  <td style="text-align:right;font-weight:600;">${escapeHtml(paidAt)}</td>
                </tr>
                ${vpa ? `<tr><td style="color:#616161;padding:3px 0;">UPI VPA</td><td style="text-align:right;font-family:monospace;">${escapeHtml(vpa)}</td></tr>` : ""}
                ${utr ? `<tr><td style="color:#616161;padding:3px 0;">UTR / RRN</td><td style="text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(utr)}</td></tr>` : ""}
                ${payment?.provider_payment_id ? `<tr><td style="color:#616161;padding:3px 0;">Payment ID</td><td style="text-align:right;font-family:monospace;">${escapeHtml(payment.provider_payment_id)}</td></tr>` : ""}
              </table>
            </div>

            <p style="margin:22px 0 0;text-align:center;font-size:12px;color:#616161;">
              Thank you for choosing <strong>${escapeHtml(restName)}</strong> via TableTalk Pro.
            </p>
          </div>
        </div>
      </div>
    `;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from,
      to: toEmail,
      subject: `Receipt for Order #${shortCode} · ${restName}`,
      text: `Hi ${custName},\n\nYour order #${shortCode} has been served at Table ${order.table_number} (${restName}).\n\nItems:\n${itemRowsText}\n\nGrand Total: ${formatInr(Number(order.grand_total || 0))}\nPayment: ${order.payment_status.toUpperCase()} (${payment?.payment_method || order.payment_method || "UPI"})\nPaid At: ${paidAt}${utr ? `\nUTR: ${utr}` : ""}${vpa ? `\nVPA: ${vpa}` : ""}\n\nThank you for dining with us!`,
      html,
    });

    return NextResponse.json({ sent: true, to: toEmail });
  } catch (err) {
    if (claimedOrderId) {
      try {
        await db.from("orders").update({ receipt_sent_at: null }).eq("id", claimedOrderId);
      } catch {
        /* ignore cleanup error */
      }
    }
    const message = err instanceof Error ? err.message : "Could not send receipt email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
