import { InvalidWebhookSignatureError, WebhookSignatureValidator } from "mercadopago";
import { UserError } from "@/lib/errors";
import { api } from "@/lib/http";
import { syncPayment } from "@/lib/mercadopago";

/** Aviso de Mercado Pago. Se valida la firma y luego se consulta el pago a su API. */
export const POST = api(async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("data.id") ?? url.searchParams.get("id");
  const type = url.searchParams.get("type") ?? url.searchParams.get("topic");
  if (!id || type !== "payment") return;
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (secret) {
    try {
      WebhookSignatureValidator.validate({ xSignature: req.headers.get("x-signature"), xRequestId: req.headers.get("x-request-id"), dataId: id, secret });
    } catch (error) {
      if (error instanceof InvalidWebhookSignatureError) throw new UserError("Firma inválida.", 401);
      throw error;
    }
  }
  await syncPayment(id);
});
