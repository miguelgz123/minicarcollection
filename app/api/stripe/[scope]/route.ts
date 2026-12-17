import { handleWebhook } from '@/lib/billing';
import { BusinessError } from '@/lib/commerce';
import Stripe from 'stripe';

export async function POST(request:Request,{params}:{params:Promise<{scope:string}>}) {
  const {scope}=await params;
  if (scope!=='platform' && scope!=='connect') return new Response(null,{status:404});
  const signature=request.headers.get('stripe-signature');
  if (!signature) return new Response(null,{status:400});
  try {
    await handleWebhook(await request.text(),signature,scope==='connect');
    return Response.json({received:true});
  } catch(error) {
    const invalid=error instanceof Stripe.errors.StripeSignatureVerificationError || error instanceof BusinessError;
    return new Response(null,{status:invalid?400:500});
  }
}
