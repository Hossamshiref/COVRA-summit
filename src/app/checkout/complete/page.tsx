import { redirect } from "next/navigation";
import { z } from "zod";

// Old success links and provider returns must reflect the server's payment status.
export default async function CheckoutReturn({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const id = z
    .string()
    .uuid()
    .safeParse(params.order || params.orderId || params.merchant_order_id);
  redirect(id.success ? "/order/" + id.data : "/my-tickets");
}
