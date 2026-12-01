import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import path from "path";
import { z } from "zod";
import {
  getCustomerConfirmationHtml,
  getInternalNotificationHtml,
  getCustomerConfirmationText,
  getInternalNotificationText,
} from "@/lib/email-templates";
import {
  getOptionalGmailEnv,
  getRequiredSupabaseServerEnv,
} from "@/lib/env/server";

const MAX_REQUEST_BYTES = 16 * 1024;
const SAFE_DB_ERROR_CODE_REGEX = /^(?:[0-9A-Z]{5}|PGRST\d{3})$/;

const optionalTrimmedString = (maxLength: number) =>
  z.preprocess(
    (val) => {
      if (val === null || val === undefined) return undefined;
      if (typeof val !== "string") return val;
      const trimmed = val.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    },
    z.string().max(maxLength).optional()
  );

const optionalLocations = z.preprocess(
  (val) => {
    if (val === null || val === undefined) return undefined;
    if (typeof val === "number") return String(val);
    if (typeof val !== "string") return val;
    const trimmed = val.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  },
  z.string().max(40).optional()
);

const bookDemoRequestSchema = z.object({
  full_name: z.string().trim().min(1, "full_name is required").max(120),
  work_email: z
    .string()
    .trim()
    .min(1, "work_email is required")
    .max(254)
    .email("Invalid work_email address"),
  organization_name: z
    .string()
    .trim()
    .min(1, "organization_name is required")
    .max(160),
  phone: optionalTrimmedString(40),
  organization_type: optionalTrimmedString(80),
  locations: optionalLocations,
  message: optionalTrimmedString(2000),
});

function isMailAccepted(result: {
  accepted?: unknown;
  rejected?: unknown;
} | null | undefined): boolean {
  if (!result) return false;
  const accepted = Array.isArray(result.accepted) ? result.accepted : [];
  const rejected = Array.isArray(result.rejected) ? result.rejected : [];
  return accepted.length > 0 && rejected.length === 0;
}

export async function POST(req: Request) {
  try {
    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
        return NextResponse.json(
          { success: false, error: "Request payload too large." },
          { status: 413 }
        );
      }
    }

    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { success: false, error: "Request payload too large." },
        { status: 413 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = bookDemoRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid demo request payload." },
        { status: 400 }
      );
    }

    const body = parsed.data;

    let supabaseEnv;
    try {
      supabaseEnv = getRequiredSupabaseServerEnv();
    } catch {
      console.error("[book-demo] Supabase integration is not configured.");
      return NextResponse.json(
        {
          success: false,
          error: "Service configuration is incomplete.",
        },
        { status: 500 }
      );
    }

    const supabase = createClient(
      supabaseEnv.NEXT_PUBLIC_SUPABASE_URL,
      supabaseEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );

    const submittedAtDate = new Date();
    const formattedDate = submittedAtDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

    const { error } = await supabase.from("demo_requests").insert([
      {
        full_name: body.full_name,
        work_email: body.work_email,
        phone: body.phone ?? null,
        organization_name: body.organization_name,
        organization_type: body.organization_type ?? null,
        locations: body.locations ?? null,
        message: body.message ?? null,
        status: "new",
      },
    ]);

    if (error) {
      const rawCode = (error as { code?: unknown }).code;
      const safeCode =
        typeof rawCode === "string" && SAFE_DB_ERROR_CODE_REGEX.test(rawCode)
          ? rawCode
          : "unknown";
      console.error("[book-demo] Supabase insert failed.", { code: safeCode });
      return NextResponse.json(
        { success: false, error: "Unable to submit demo request." },
        { status: 500 }
      );
    }

    // Keep outbound public email notifications disabled by default until
    // a verified distributed abuse-prevention mechanism (e.g. CAPTCHA + Redis rate limit)
    // is enabled and BOOK_DEMO_EMAIL_ENABLED="true" is explicitly set.
    if (process.env.BOOK_DEMO_EMAIL_ENABLED !== "true") {
      return NextResponse.json({
        success: true,
        emailSent: false,
        emailStatus: "disabled",
      });
    }

    const gmailConfig = getOptionalGmailEnv();
    if (!gmailConfig) {
      console.warn(
        "[book-demo] Email notifications disabled: Gmail SMTP credentials are not configured."
      );
      return NextResponse.json({
        success: true,
        emailSent: false,
        emailStatus: "disabled",
      });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailConfig.user,
        pass: gmailConfig.pass,
      },
    });

    const customerData = {
      full_name: body.full_name,
      organization_name: body.organization_name,
      organization_type: body.organization_type ?? "N/A",
      work_email: body.work_email,
      submitted_date: formattedDate,
    };

    const internalData = {
      full_name: body.full_name,
      work_email: body.work_email,
      phone: body.phone ?? "",
      organization_name: body.organization_name,
      organization_type: body.organization_type ?? "N/A",
      locations: body.locations ?? "",
      message: body.message ?? "",
      submitted_at: submittedAtDate.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),
    };

    const customerHtml = getCustomerConfirmationHtml(customerData);
    const customerText = getCustomerConfirmationText(customerData);

    const internalHtml = getInternalNotificationHtml(internalData);
    const internalText = getInternalNotificationText(internalData);

    const mailUser = gmailConfig.user;
    const logoPath = path.join(
      process.cwd(),
      "public",
      "logo",
      "viala_logo_white.png"
    );

    let customerAccepted = false;
    try {
      const customerResult = await transporter.sendMail({
        from: `"Platform Demo" <${mailUser}>`,
        to: body.work_email,
        subject: "Your Demo Booking Request Received",
        html: customerHtml,
        text: customerText,
        attachments: [
          {
            filename: "viala_logo.png",
            path: logoPath,
            cid: "vialalogo",
          },
        ],
      });
      customerAccepted = isMailAccepted(customerResult);
    } catch {
      console.error("[book-demo] Customer confirmation email delivery failed.");
    }

    let internalAccepted = false;
    try {
      const internalResult = await transporter.sendMail({
        from: `"Demo Lead System" <${mailUser}>`,
        to: mailUser,
        subject: "New Demo Request Received",
        html: internalHtml,
        text: internalText,
        attachments: [
          {
            filename: "viala_logo.png",
            path: logoPath,
            cid: "vialalogo",
          },
        ],
      });
      internalAccepted = isMailAccepted(internalResult);
    } catch {
      console.error("[book-demo] Internal notification email delivery failed.");
    }

    if (customerAccepted && internalAccepted) {
      return NextResponse.json({
        success: true,
        emailSent: true,
        emailStatus: "sent",
      });
    }

    if (customerAccepted || internalAccepted) {
      console.warn(
        "[book-demo] Partial email delivery: only one of two notifications was accepted."
      );
      return NextResponse.json({
        success: true,
        emailSent: true,
        emailStatus: "partial",
      });
    }

    return NextResponse.json({
      success: true,
      emailSent: false,
      emailStatus: "failed",
    });
  } catch {
    console.error("[book-demo] Unexpected request processing failure.");
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
