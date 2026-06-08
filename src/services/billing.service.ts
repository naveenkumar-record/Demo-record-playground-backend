import crypto                        from "crypto";
import Razorpay                      from "razorpay";
import { getApiKeyModel }            from "../models/api-key.model";
import { SkillVerificationModel }    from "../models/skill-verification.model";
import { InvoiceModel }              from "../models/invoice.model";
import { MembersPaymentDetailModel } from "../models/members-payment-detail.model";
import { MemberOrganizationModel }   from "../models/member-organization.model";
import { MemberUserAccessModel }     from "../models/member-user-access.model";
import { ApiError }                  from "../utils/api-error";
import { HTTP_STATUS }               from "../constants/http.constants";

// ── Constants ─────────────────────────────────────────────────────────────────

const RATE_PER_VERIFICATION = 28;   // ₹28 per API request (all statuses)
const GST_RATE              = 0.18; // 18%

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const resolveRole = async (userId: string, orgId: string) => {
  const owned = await MemberOrganizationModel.findOne({ userId, orgId });
  if (owned) return "owner";
  const access = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!access) throw new ApiError(HTTP_STATUS.FORBIDDEN, "No access to this organization");
  return access.role;
};

const getRazorpay = () =>
  new Razorpay({
    key_id:     process.env.RAZORPAY_KEY_ID     ?? "",
    key_secret: process.env.RAZORPAY_KEY_SECRET ?? "",
  });

// ── GET /billing/overview ─────────────────────────────────────────────────────

export const getBillingOverviewService = async (userId: string, orgId: string) => {
  await resolveRole(userId, orgId);

  // Get all LIVE API keys for this org
  const liveKeys = await getApiKeyModel("live").find(
    { orgId, mode: "live" },
    { keyId: 1, name: 1, _id: 0 },
  ).lean();
  const liveKeyIds = liveKeys.map(k => k.keyId);

  // ── Current month stats ───────────────────────────────────────────────────
  const now             = new Date();
  const thisMonth       = now.getMonth();       // 0-based
  const thisYear        = now.getFullYear();
  const startOfMonth    = new Date(thisYear, thisMonth, 1);
  const endOfMonth      = new Date(thisYear, thisMonth + 1, 0, 23, 59, 59, 999);
  const daysInThisMonth = new Date(thisYear, thisMonth + 1, 0).getDate();

  const currentReqs = await SkillVerificationModel.find({
    keyId:     { $in: liveKeyIds },
    createdAt: { $gte: startOfMonth, $lte: endOfMonth },
  }).lean();

  const totalRequests = currentReqs.length;
  const subtotal      = totalRequests * RATE_PER_VERIFICATION;
  const gst           = Math.round(subtotal * GST_RATE * 100) / 100;
  const total         = Math.round((subtotal + gst) * 100) / 100;

  // Daily chart (all days in current month, missing days = 0)
  const dailyMap = new Map<number, number>();
  for (const v of currentReqs) {
    const d = new Date(v.createdAt).getDate();
    dailyMap.set(d, (dailyMap.get(d) ?? 0) + 1);
  }
  const chartData: { day: string; requests: number }[] = [];
  for (let d = 1; d <= daysInThisMonth; d++) {
    chartData.push({ day: `${MONTH_NAMES[thisMonth]} ${d}`, requests: dailyMap.get(d) ?? 0 });
  }

  // Key breakdown
  const keyBreakdown = liveKeys.map(k => {
    const count = currentReqs.filter(v => v.keyId === k.keyId).length;
    return { keyId: k.keyId, keyName: k.name, count, amount: count * RATE_PER_VERIFICATION };
  }).filter(k => k.count > 0);

  let pendingInvoice: {
    invoiceId:     string;
    month:         number;
    year:          number;
    totalRequests: number;
    subtotal:      number;
    gst:           number;
    total:         number;
    status:        string;
    dueDate:       Date;
    overdue:       boolean;   // day 16+ and still unpaid
  } | null = null;

  const today         = now.getDate();
  const lastMonthDate = new Date(thisYear, thisMonth - 1, 1);
  const lastMonth0    = lastMonthDate.getMonth();   // 0-based
  const lastMonthYear = lastMonthDate.getFullYear();
  const lastMonth1    = lastMonth0 + 1;             // 1-based

  // invoiceId is org-scoped to guarantee global uniqueness
  const invoiceId = `INV-${orgId.slice(0, 8)}-${lastMonthYear}-${String(lastMonth1).padStart(2, "0")}`;

  // Last month's verification counts
  const lmStart    = new Date(lastMonthYear, lastMonth0, 1);
  const lmEnd      = new Date(lastMonthYear, lastMonth0 + 1, 0, 23, 59, 59, 999);
  const lmCount    = await SkillVerificationModel.countDocuments({
    keyId:     { $in: liveKeyIds },
    createdAt: { $gte: lmStart, $lte: lmEnd },
  });
  const lmSubtotal = lmCount * RATE_PER_VERIFICATION;
  const lmGst      = Math.round(lmSubtotal * GST_RATE * 100) / 100;
  const lmTotal    = Math.round((lmSubtotal + lmGst) * 100) / 100;

  if (lmCount > 0) {

    const invoice = await InvoiceModel.findOneAndUpdate(
      { orgId, month: lastMonth1, year: lastMonthYear },
      {
        $setOnInsert: {
          invoiceId,
          orgId,
          month:    lastMonth1,
          year:     lastMonthYear,
          subtotal: lmSubtotal,
          gst:      lmGst,
          total:    lmTotal,
          status:   "pending",
          dueDate:  new Date(thisYear, thisMonth, 15), // grace until 15th
        },
        // Always update the count so older documents with totalVerifications=0
        // get corrected on the next overview load.
        $set: { totalVerifications: lmCount },
      },
      { upsert: true, new: true },
    ).lean();

    const alreadyPaid = await MembersPaymentDetailModel
      .findOne({ orgId, invoiceId: invoice!.invoiceId })
      .lean();

    if (!alreadyPaid) {
      const overdue = today > 15;  // past grace period

      pendingInvoice = {
        invoiceId:     invoice!.invoiceId,
        month:         invoice!.month,
        year:          invoice!.year,
        totalRequests: invoice!.totalVerifications,   // DB stores as totalVerifications
        subtotal:      invoice!.subtotal,
        gst:           invoice!.gst,
        total:         invoice!.total,
        status:        invoice!.status,
        dueDate:       invoice!.dueDate,
        overdue,
      };

      // Day 16+: deactivate all live keys until invoice is paid
      if (overdue) {
        await getApiKeyModel("live").updateMany(
          { orgId, mode: "live", isActive: true },
          { $set: { isActive: false } },
        );
      }
    }
  }

  // ── Last paid invoice ─────────────────────────────────────────────────────
  const lastPayment = await MembersPaymentDetailModel
    .findOne({ orgId, status: "paid" })
    .sort({ paidAt: -1 })
    .lean();

  let lastPaidInvoice: {
    invoiceId: string;
    month:     number;
    year:      number;
    total:     number;
    paidAt:    Date;
  } | null = null;

  if (lastPayment) {
    const inv = await InvoiceModel.findOne({ invoiceId: lastPayment.invoiceId }).lean();
    if (inv) {
      lastPaidInvoice = {
        invoiceId: inv.invoiceId,
        month:     inv.month,
        year:      inv.year,
        total:     inv.total,
        paidAt:    lastPayment.paidAt,
      };
    }
  }

  return {
    currentMonth: {
      month: thisMonth + 1,
      year:  thisYear,
      totalRequests,
      subtotal,
      gst,
      total,
      chartData,
      keyBreakdown,
    },
    pendingInvoice,
    lastPaidInvoice,
  };
};

// ── GET /billing/history ──────────────────────────────────────────────────────

export const getBillingHistoryService = async (userId: string, orgId: string) => {
  await resolveRole(userId, orgId);

  const invoices = await InvoiceModel
    .find({ orgId, total: { $gt: 0 } })   // skip ₹0 invoices
    .sort({ year: -1, month: -1 })
    .lean();

  const invoiceIds = invoices.map(i => i.invoiceId);
  const payments   = await MembersPaymentDetailModel
    .find({ orgId, invoiceId: { $in: invoiceIds } })
    .lean();
  const paymentMap = Object.fromEntries(payments.map(p => [p.invoiceId, p]));

  return invoices.map(inv => {
    const payment = paymentMap[inv.invoiceId];
    return {
      invoiceId:     inv.invoiceId,
      month:         inv.month,
      year:          inv.year,
      totalRequests: inv.totalVerifications,   // DB stores as totalVerifications
      subtotal:      inv.subtotal,
      gst:           inv.gst,
      total:         inv.total,
      status:        payment ? "paid" : inv.status,
      createdAt:     inv.createdAt,
      paidAt:        payment?.paidAt ?? null,
    };
  });
};

// ── POST /billing/order ───────────────────────────────────────────────────────

export const createRazorpayOrderService = async (
  userId:    string,
  orgId:     string,
  invoiceId: string,
) => {
  await resolveRole(userId, orgId);

  const invoice = await InvoiceModel.findOne({ orgId, invoiceId }).lean();
  if (!invoice) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Invoice not found");
  if (invoice.status === "paid") throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invoice already paid");

  // Guard against edge case: payment detail exists but invoice status was not updated
  const existingPayment = await MembersPaymentDetailModel.findOne({ orgId, invoiceId }).lean();
  if (existingPayment) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invoice already paid");

  const razorpay = getRazorpay();

  const order = await razorpay.orders.create({
    amount:   Math.round(invoice.total * 100), // paise
    currency: "INR",
    receipt:  invoiceId,
    notes:    { orgId, invoiceId },
  });

  return {
    orderId:   order.id,
    amount:    order.amount,
    currency:  order.currency,
    invoiceId,
  };
};



export const verifyPaymentService = async (
  userId:  string,
  orgId:   string,
  data: {
    invoiceId:          string;
    razorpayOrderId:    string;
    razorpayPaymentId:  string;
    razorpaySignature:  string;
  },
) => {
  await resolveRole(userId, orgId);

  const { invoiceId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = data;

  const expectedSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET ?? "")
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  if (expectedSig !== razorpaySignature) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid payment signature");
  }

  const invoice = await InvoiceModel.findOne({ orgId, invoiceId }).lean();
  if (!invoice) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Invoice not found");

  await MembersPaymentDetailModel.create({
    orgId,
    invoiceId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    status: "paid",
    amount: invoice.total,
    paidAt: new Date(),
  });

  await InvoiceModel.findOneAndUpdate({ orgId, invoiceId }, { status: "paid" });

  // Reactivate all live keys once payment is confirmed
  await getApiKeyModel("live").updateMany(
    { orgId, mode: "live" },
    { $set: { isActive: true } },
  );

  return { success: true };
};
