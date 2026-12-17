// Migración 12. Los precios históricos y los enlaces de anuncios existentes se conservan.
// El dinero de las nuevas operaciones se expresa en céntimos de euro y los tipos en puntos básicos.
export const commerce = {
  v: 12, what: 'vendedores, tarifas versionadas, pedidos por vendedor, pagos directos y suscripciones',
  /** @param {import('node:sqlite').DatabaseSync} db */
  up(db) {
    db.exec(`
      CREATE TABLE tariffs (
        id INTEGER PRIMARY KEY, buyer INTEGER NOT NULL, free INTEGER NOT NULL,
        premium INTEGER NOT NULL, shop INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CHECK (buyer BETWEEN 0 AND 2000 AND free BETWEEN 0 AND 2000 AND premium BETWEEN shop AND free
          AND shop>=0 AND free+buyer BETWEEN 1 AND 3000 AND shop+buyer>0)
      );
      INSERT INTO tariffs (buyer,free,premium,shop) VALUES (400,800,700,500);
      CREATE TABLE merchants (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        country TEXT, shop_name TEXT, dispatch_days INTEGER NOT NULL DEFAULT 3,
        account TEXT UNIQUE, enabled INTEGER NOT NULL DEFAULT 0, customer TEXT UNIQUE,
        plan TEXT NOT NULL DEFAULT 'free' CHECK(plan IN ('free','premium','shop')),
        plan_until INTEGER, subscription TEXT UNIQUE, billing_status TEXT,
        signup_at INTEGER, signup_plan TEXT, signup_url TEXT, signup_id TEXT,
        last_sync INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE avatars (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, image BLOB NOT NULL,
        version TEXT NOT NULL
      );
      CREATE TABLE admin_log (
        id INTEGER PRIMARY KEY, actor INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL,
        target TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE payment_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT, buyer_id INTEGER NOT NULL REFERENCES users(id),
        seller_id INTEGER NOT NULL REFERENCES users(id), plan TEXT NOT NULL,
        subtotal INTEGER NOT NULL, shipping INTEGER NOT NULL, buyer_fee INTEGER NOT NULL, seller_fee INTEGER NOT NULL,
        mode TEXT NOT NULL CHECK(mode IN ('sandbox','test','live')), account TEXT, country TEXT,
        state TEXT NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','pending','paid','void','refunded')),
        attempt INTEGER NOT NULL DEFAULT 0, started INTEGER, session_id TEXT UNIQUE, checkout_url TEXT, intent TEXT UNIQUE,
        refunded INTEGER NOT NULL DEFAULT 0, fee_refunded INTEGER NOT NULL DEFAULT 0, dispute TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, paid_at TEXT,
        CHECK (buyer_id<>seller_id AND subtotal>0 AND shipping>=0 AND buyer_fee>=0 AND seller_fee>=0
          AND buyer_fee+seller_fee<subtotal AND refunded BETWEEN 0 AND subtotal+shipping)
      );
      CREATE INDEX pay_buyer ON payment_orders(buyer_id,created_at);
      CREATE INDEX pay_seller ON payment_orders(seller_id,created_at);
      CREATE TABLE payment_events (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE listings ADD COLUMN base_cents INTEGER;
      ALTER TABLE listings ADD COLUMN tariff_id INTEGER REFERENCES tariffs(id);
      ALTER TABLE listings ADD COLUMN shipping INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE listings ADD COLUMN domestic TEXT;
      ALTER TABLE listings ADD COLUMN card_condition TEXT;
      ALTER TABLE deals ADD COLUMN order_id INTEGER REFERENCES payment_orders(id);
      ALTER TABLE deals ADD COLUMN tracking TEXT;
      CREATE INDEX deal_order ON deals(order_id);
      CREATE INDEX listings_seller_status ON listings(seller_id,status);
      CREATE INDEX open_moderation ON reports(status,created_at);

      -- Cancelar una reserva de grupo antes del pago libera todas sus unidades. También abarca caducidad y moderación.
      CREATE TRIGGER cancel_unpaid_group AFTER UPDATE OF status ON deals
      WHEN OLD.status='accepted' AND NEW.status='cancelled' AND
        EXISTS(SELECT 1 FROM payment_orders WHERE id=NEW.order_id AND state='ready')
      BEGIN
        UPDATE payment_orders SET state='void' WHERE id=NEW.order_id;
        INSERT INTO messages(deal_id,sender_id,body) SELECT id,NULL,'#groupcancel|'
          FROM deals WHERE order_id=NEW.order_id AND status='accepted';
        UPDATE listings SET status='active' WHERE status='reserved' AND id IN (
          SELECT listing_id FROM deals WHERE order_id=NEW.order_id AND status='accepted');
        UPDATE deals SET status='cancelled',step_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP
          WHERE order_id=NEW.order_id AND status='accepted';
      END;
    `);
  }
};

// Control de cambios de un anuncio y conciliación de la comisión con el cargo de origen.
export const reconciliation = {
  v:13, what:'versiones de anuncios, entorno de cobro y devolución de comisiones',
  /** @param {import('node:sqlite').DatabaseSync} db */
  up(db){
    db.exec(`
      ALTER TABLE listings ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE merchants ADD COLUMN account_mode TEXT CHECK(account_mode IN ('test','live'));
      ALTER TABLE merchants ADD COLUMN billing_mode TEXT CHECK(billing_mode IN ('test','live'));
      ALTER TABLE payment_orders ADD COLUMN charge TEXT;
      CREATE UNIQUE INDEX payment_charge ON payment_orders(charge) WHERE charge IS NOT NULL;
      CREATE INDEX payment_date ON payment_orders(mode,paid_at);
      CREATE INDEX deals_listing_status ON deals(listing_id,status);
    `);
  },
};

// Fechas de eventos independientes para que las entregas fuera de orden no reviertan una resolución.
export const providerState = {
  v:14, what:'seguimiento de disputas, conexión del vendedor y sesiones de suscripción',
  /** @param {import('node:sqlite').DatabaseSync} db */
  up(db) {
    db.exec(`
      ALTER TABLE merchants ADD COLUMN account_sync INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE merchants ADD COLUMN signup_token TEXT;
      CREATE TABLE payment_disputes (
        id TEXT PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES payment_orders(id),
        amount INTEGER NOT NULL, state TEXT NOT NULL, event_at INTEGER NOT NULL, closed INTEGER NOT NULL
      );
      CREATE INDEX disputes_by_order ON payment_disputes(order_id,closed);
    `);
  }
};

// Solo las tres fotos originales de la portada. Las copias autorizadas sobreviven a los despliegues y entran en el backup.
export const coverImages = {
  v:15, what:'copias aprobadas de los tres blísteres de portada',
  /** @param {import('node:sqlite').DatabaseSync} db */
  up(db) {
    db.exec(`CREATE TABLE cover_images (
      code TEXT PRIMARY KEY, version TEXT UNIQUE NOT NULL, image BLOB NOT NULL,
      owner INTEGER NOT NULL REFERENCES users(id), saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  }
};
