import { z } from "zod";
import { uploadReceipt } from "./receipts";
export async function transfer(form: FormData) {
  const fields = z
    .object({
      sender: z.string().trim().min(3).max(120),
      reference: z
        .string()
        .trim()
        .regex(/^[a-zA-Z0-9-]{5,80}$/),
      amount: z.coerce.number().positive().max(9999999).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!fields.success) throw new Error("transfer");
  const { sender, reference, amount } = fields.data;
  const receipt = await uploadReceipt(form.get("receipt"));
  return {
    instapay_sender: sender,
    instapay_reference: reference.toUpperCase(),
    receipt_amount: amount ?? null,
    instapay_receipt_path: receipt.path,
    instapay_receipt_hash: receipt.hash,
  };
}
