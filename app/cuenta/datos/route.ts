import { all, get } from '@/lib/db';
import { currentUser } from '@/lib/auth';

// Copia de los datos del usuario (derecho de acceso y portabilidad), en JSON.
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response('Unauthorized', { status: 401 });
  const id = user.id;
  const data = {
    exported_at: new Date().toISOString(),
    profile: get('SELECT username, seller_type, location, bio, public, created_at, terms_at, email, email_pending, lang, notify_wish, notify_msgs FROM users WHERE id = ?', id),
    seller: get('SELECT country,shop_name,dispatch_days,enabled,plan,plan_until,billing_status FROM merchants WHERE user_id=?',id),
    orders_bought: all('SELECT id,subtotal,shipping,buyer_fee,state,mode,refunded,dispute,created_at,paid_at FROM payment_orders WHERE buyer_id=?',id),
    orders_sold: all('SELECT id,subtotal,shipping,buyer_fee,seller_fee,plan,state,mode,refunded,fee_refunded,dispute,created_at,paid_at FROM payment_orders WHERE seller_id=?',id),
    garage: all('SELECT g.car_id, c.name, c.year, c.series, g.condition, g.packaging, g.qty, g.paid, g.note, g.created_at FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ?', id),
    wishlist: all('SELECT w.car_id, c.name, w.created_at FROM wishlist w JOIN cars c ON c.id = w.car_id WHERE w.user_id = ?', id),
    cart: all('SELECT i.listing_id, l.car_id, c.name, l.price, i.created_at FROM cart_items i JOIN listings l ON l.id = i.listing_id JOIN cars c ON c.id = l.car_id WHERE i.user_id = ?', id),
    listings: all('SELECT l.id, l.car_id, c.name, l.price,l.base_cents,l.tariff_id,l.shipping,l.domestic,l.card_condition, l.condition, l.packaging, l.description, l.status, l.created_at, l.sold_at FROM listings l JOIN cars c ON c.id = l.car_id WHERE l.seller_id = ?', id),
    purchases: all(`SELECT l.id, l.car_id, c.name, l.price, l.sold_at FROM listings l JOIN cars c ON c.id = l.car_id WHERE l.buyer_id = ? AND l.status = 'sold'`, id),
    deals: all(`SELECT d.id, d.listing_id, d.order_id,d.tracking, d.car_id, d.price, d.status, d.created_at, d.updated_at, CASE WHEN d.seller_id = ? THEN 'seller' ELSE 'buyer' END role FROM deals d WHERE d.seller_id = ? OR d.buyer_id = ?`, id, id, id),
    messages_sent: all('SELECT deal_id, body, created_at FROM messages WHERE sender_id = ?', id),
    ratings_given: all('SELECT deal_id, stars, comment, created_at FROM ratings WHERE from_id = ?', id),
    ratings_received: all('SELECT deal_id, stars, comment, created_at FROM ratings WHERE to_id = ?', id),
    lists: all('SELECT l.name, l.note, l.public, l.created_at, (SELECT group_concat(car_id) FROM list_items i WHERE i.list_id = l.id) cars FROM lists l WHERE l.user_id = ?', id),
    following: all('SELECT u.username, f.created_at FROM follows f JOIN users u ON u.id = f.followed_id WHERE f.follower_id = ?', id),
    catalog_suggestions: all('SELECT car_id, kind, details, url, status, created_at FROM suggestions WHERE user_id = ?', id),
    reports_made: all('SELECT kind, target_id, reason, details, status, created_at FROM reports WHERE reporter_id = ?', id),
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="mis-datos-${user.username}.json"`, 'cache-control': 'no-store' },
  });
}
