import { Flash } from '@/components/ui';
import Link from 'next/link';
import { i18n } from '@/lib/i18n';
import { db, all, get } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { flat } from '@/lib/safe';
import { legalReady } from '@/lib/legal';
import { mailConfigured } from '@/lib/mail';
import { openReports } from '@/lib/moderation';
import { openSuggestions } from '@/lib/social';
import { paymentMode, rates } from '@/lib/orders.mjs';
import { euros, percent, PLANS, type Tariff } from '@/lib/fees.mjs';
import { PageHead } from '@/components/estilos/PageHead';
import { SubmitButton } from '@/components/client';
import { Forecast } from '@/components/commerce/Forecast';
import { Covers } from './covers';
import { AdminRecords } from './records';
import { setTariff } from './actions';

export async function generateMetadata(){
  const {t}=await i18n();
  return {title:t('Administración')};
}

const count=(sql:string,...args:(string|number)[])=>get<{n:number}>(sql,...args)!.n;

async function Overview(){
  const {t,num,locale,date}=await i18n();
  const mode=paymentMode();
  // Un servidor desactivado conserva sus cifras reales. Las pruebas se contabilizan por separado.
  const ledger=mode==='disabled'?'live':mode;
  const fmt=(v:number)=>euros(v,locale);
  const stats=get<{n:number;gross:number;fees:number;returns:number;feeReturns:number}>(`
    SELECT count(*) n,coalesce(sum(subtotal+shipping),0) gross,coalesce(sum(buyer_fee+seller_fee),0) fees,
      coalesce(sum(refunded),0) returns,coalesce(sum(fee_refunded),0) feeReturns
    FROM payment_orders WHERE mode=? AND paid_at>=date('now','-29 days')`,ledger)!;
  const sales=all<{day:string;n:number;amount:number}>(`WITH RECURSIVE days(day) AS
    (SELECT date('now','-29 days') UNION ALL SELECT date(day,'+1 day') FROM days WHERE day<date('now'))
    SELECT day,count(p.id) n,coalesce(sum(p.subtotal+p.shipping),0) amount
    FROM days LEFT JOIN payment_orders p ON date(p.paid_at)=day AND p.mode=? GROUP BY day ORDER BY day`,ledger);
  const top=Math.max(1,...sales.map(s=>s.amount));
  const subscriptions=all<{plan:'premium'|'shop';n:number}>(`SELECT plan,count(*) n FROM merchants WHERE plan_until>unixepoch()
    AND plan<>'free' AND billing_status=? AND (billing_mode=? OR (?='sandbox' AND billing_mode IS NULL))
    GROUP BY plan`,ledger==='sandbox'?'sandbox':'active',ledger,ledger);
  const monthly=subscriptions.reduce((sum,r)=>sum+PLANS[r.plan].monthly*r.n,0);
  const members=count('SELECT COUNT(*) n FROM users WHERE deleted_at IS NULL');
  const offers=count("SELECT COUNT(*) n FROM listings WHERE status='active'");
  const sellers=count("SELECT COUNT(DISTINCT seller_id) n FROM listings WHERE status='active'");
  const waiting=count("SELECT COUNT(*) n FROM payment_orders WHERE mode=? AND state='pending'",ledger);
  const problems=count('SELECT COUNT(*) n FROM payment_orders WHERE mode=? AND dispute IS NOT NULL',ledger);
  const checks:[string,boolean][]=[
    [t('Dirección pública HTTPS'),/^https:\/\//.test(process.env.SITE_URL??'')],
    [t('Titular y contacto legal'),legalReady()],
    [t('Correo transaccional'),mailConfigured()],
    [t('Administradores de producción'),(process.env.ADMIN_USER_IDS??'').split(',').some(x=>Number(x)>0 && !!get('SELECT 1 FROM users WHERE id=? AND deleted_at IS NULL AND suspended=0',Number(x)))],
    [t('Cobros reales de Stripe'),mode==='live'],
    [t('Base sin cuentas de ejemplo'),!get("SELECT 1 FROM users WHERE username='demo'")],
  ];
  return <>
    <PageHead title={t('Resumen del mercado')} line={t('Últimos 30 días · importes en euros · UTC')} action={<Link className="btn ghost" href="/admin?ver=tarifas#simulador">{t('Simular ingresos')}</Link>}/>
    {mode!=='live' && <p className="mc-notice">{mode==='disabled'?t('Cobros desactivados. Se muestra el histórico real.'):t('Entorno de prueba. Estas cifras no representan ingresos reales.')}</p>}
    <div className="mc-stats">
      <div><span>{t('Cobros a compradores')}</span><strong>{fmt(stats.gross)}</strong><small>{num(stats.n)} {t('pedidos pagados')}</small></div>
      <div><span>{t('Comisiones brutas')}</span><strong>{fmt(stats.fees)}</strong><small>{t('Comisión devuelta')} · {fmt(stats.feeReturns)}</small></div>
      <div><span>{t('Reembolsos')}</span><strong>{fmt(stats.returns)}</strong><small>{t('En disputa')} · {num(problems)}</small></div>
      <div><span>{t('Cuotas mensuales activas')}</span><strong>{fmt(monthly)}</strong><small>{subscriptions.map(s=>num(s.n)+' '+t(PLANS[s.plan].name)).join(' · ')||t('Sin suscripciones')}</small></div>
    </div>
    <p className="muted small">{t('Las devoluciones corresponden a pedidos pagados en este periodo. Las cuotas activas estiman el ingreso recurrente a fecha de hoy. Las cifras no incluyen costes ni impuestos.')}</p>
    <div className="mc-split mc-overview">
      <div>
        <h2>{t('Cobros diarios')}</h2>
        <div className="mc-chart">
          {sales.map(s=><div key={s.day} title={date(s.day+' 00:00:00')+' · '+fmt(s.amount)}>
            <span style={{height:(100*s.amount/top)+'%'}}/>
          </div>)}
          {!stats.n && <p>{t('Aún no hay cobros en este periodo.')}</p>}
        </div>
        <div className="mc-between muted small"><span>{date(sales[0].day+' 00:00:00')}</span><span>{date(sales[29].day+' 00:00:00')}</span></div>
        <details>
          <summary>{t('Ver datos por día')}</summary>
          <dl className="mc-totals">{sales.map(s=><div key={s.day}><dt>{date(s.day+' 00:00:00')} · {num(s.n)}</dt><dd>{fmt(s.amount)}</dd></div>)}</dl>
        </details>
      </div>
      <section className="mc-summary">
        <h2>{t('Actividad actual')}</h2>
        <div className="mc-queue">
          {([['/admin?ver=usuarios',t('Usuarios'),members],['/admin?ver=usuarios&estado=ventas',t('Vendedores activos'),sellers],
            ['/admin?ver=anuncios&estado=active',t('Anuncios activos'),offers],['/admin?ver=pedidos&estado=pending',t('Pagos iniciados'),waiting],
            ['/admin/denuncias',t('Denuncias pendientes'),openReports()],['/admin/sugerencias',t('Avisos del catálogo'),openSuggestions()]] as [string,string,number][]).map(([href,label,n])=>
              <Link key={href} href={href}><span>{label}</span><b>{num(n)} →</b></Link>)}
        </div>
      </section>
    </div>
    <section className="mc-summary mc-export">
      <h2>{t('Exportar comisiones')}</h2>
      <form className="row" action="/admin/exportar">
        <label>{t('Mes del cobro')} <input type="month" name="mes" required defaultValue={new Date().toISOString().slice(0,7)}/></label>
        <button className="btn ghost">{t('Descargar CSV')}</button>
      </form>
      <p className="muted small">{t('Periodo de cobro en UTC. Se excluyen las suscripciones.')}</p>
    </section>
    <section className="mc-readiness">
      <h2>{t('Preparación para publicar')}</h2>
      <ul>{checks.map(([label,ready])=><li key={label}><span>{label}</span><span className={'mc-status '+(ready?'paid':'ready')}>{ready?t('Configurado'):t('Pendiente')}</span></li>)}</ul>
      <p className="muted small">{t('Estas comprobaciones son locales. Valida con el proveedor los pagos, los reembolsos, el correo y las notificaciones antes de publicar.')}</p>
    </section>
  </>;
}

async function Tariffs(){
  const {t,locale,dateTime}=await i18n();
  const tariff=rates(db);
  const history=all<Tariff & {created_at:string}>('SELECT * FROM tariffs ORDER BY id DESC LIMIT 12');
  const fields:[keyof Omit<Tariff,'id'>,string][]=[['buyer',t('Comprador')],['free',t('Vendedor · Gratis')],['premium',t('Vendedor · Premium')],['shop',t('Vendedor · Tienda')]];
  return <>
    <PageHead title={t('Tarifas')} line={t('Los cambios solo se aplican a anuncios nuevos o editados con la aceptación del vendedor.')}
      action={<Link className="btn ghost" href="/planes">{t('Ver planes')}</Link>}/>
    <div className="mc-split">
      <form action={setTariff} className="form-col">
        <input type="hidden" name="version" value={tariff.id}/>
        <div className="mc-fields">
          {fields.map(([key,title])=><label key={key}>{title} (%)
            <input name={key} type="number" min="0" max="20" step="0.01" defaultValue={tariff[key]/100} required/>
          </label>)}
        </div>
        <p className="small muted">{t('Máximo del 20 % por parte y del 30 % combinado. La cuota de venta no puede subir al mejorar de plan.')}</p>
        <label>{t('Motivo del cambio')}<input name="note" required minLength={5} maxLength={500}/></label>
        <label className="check"><input type="checkbox" name="confirm" value="1" required/>{t('Publicar estas tarifas para los próximos anuncios')}</label>
        <div><SubmitButton>{t('Actualizar tarifas')}</SubmitButton></div>
      </form>
      <section className="mc-summary">
        <h2>{t('Versiones recientes')}</h2>
        {history.map(h=><p key={h.id}><b>#{h.id} · {dateTime(h.created_at)}</b><br/><span className="small">{fields.map(([k,label])=>label+' '+percent(h[k],locale)).join(' · ')}</span></p>)}
      </section>
    </div>
    <Forecast tariff={tariff}/>
  </>;
}

export default async function Admin({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  await requireAdmin();
  const sp=flat(await searchParams);
  return <>
    {sp.ok==='1' && <p role="status" className="flash ok">{(await i18n()).t('Cambios guardados.')}</p>}
    <Flash error={sp.error}/>
    {sp.ver==='portada'?<Covers/>:sp.ver==='tarifas'?<Tariffs/>:sp.ver && ['usuarios','anuncios','pedidos','registro'].includes(sp.ver)
      ? <AdminRecords tab={sp.ver} q={sp.q??''} state={sp.estado??''} pag={sp.pag}/>:<Overview/>}
  </>;
}
