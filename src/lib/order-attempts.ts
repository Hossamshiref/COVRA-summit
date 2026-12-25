type Attempt = {
  email: string;
  status: string;
  paymentMethod?: string;
  instapaySender?: string;
  transactionId?: string;
  hasReceipt?: boolean;
  needsReceipt?: boolean;
};

// Presentation only. No payment, receipt or ticket action is ever applied to a group.
export function groupAttempts<T extends Attempt>(orders: T[]) {
  const buckets = new Map<string, number>();
  const candidates = orders.map((order) => {
    const { status, paymentMethod, transactionId, hasReceipt, needsReceipt } =
      order;
    if (
      !["failed", "pending"].includes(status) ||
      transactionId ||
      needsReceipt ||
      (status === "pending" && (hasReceipt || paymentMethod === "instapay"))
    )
      return [];
    const email = order.email.trim().toLowerCase();
    const keys: string[] = [];
    if (/^[^@\s]+@[^@\s]+$/.test(email)) keys.push("email:" + email);
    if (paymentMethod === "instapay") {
      const sender = order.instapaySender?.trim().toLowerCase() || "";
      const phone = sender
        .replace(/[ ()-]/g, "")
        .replace(/^(?:\+20|0020|20)(1[0125]\d{8})$/, "0$1");
      if (/^01[0125]\d{8}$/.test(phone)) keys.push("sender:" + phone);
      else if (/^[\w.-]+@[\w.-]+$/.test(sender)) keys.push("sender:" + sender);
    }
    return keys.map((k) => [status, paymentMethod, k].join("|"));
  });
  for (const keys of candidates)
    for (const key of keys) buckets.set(key, (buckets.get(key) || 0) + 1);
  const grouped = new Map<string, { items: T[]; bySender: boolean }>();
  const result: { items: T[]; bySender: boolean }[] = [];
  orders.forEach((order, i) => {
    // Prefer a repeated email. Never transitively merge different senders through a shared email.
    const key = candidates[i].find((k) => (buckets.get(k) || 0) > 1);
    const existing = key && grouped.get(key);
    if (existing) {
      existing.items.push(order);
      return;
    }
    const group = { items: [order], bySender: !!key?.includes("|sender:") };
    if (key) grouped.set(key, group);
    result.push(group);
  });
  return result;
}
