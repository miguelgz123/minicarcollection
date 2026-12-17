import { test, expect, type Page, type Browser } from '@playwright/test';

const car='1997-toyota-supra-2025-jcp14-spectraflame-british-racing-green';
const base='http://127.0.0.1:3245';

async function local(page:Page){
  // Las pruebas no dependen de Internet ni descargan fotografías externas.
  await page.route('https://**',r=>r.abort());
}
async function login(page:Page,user:string){
  await local(page);
  await page.goto('/login?next=/');
  await page.locator('input[name=username]').fill(user);
  await page.locator('input[name=password]').fill('demo1234');
  await page.locator('input[name=password]').press('Enter');
  await page.waitForURL(base+'/');
}
async function newUser(browser:Browser,name:string){
  const page=await browser.newPage({baseURL:base,locale:'es-ES',reducedMotion:'reduce'});
  await login(page,name);
  return page;
}
async function noScroll(page:Page){
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),page.url()).toBeLessThanOrEqual(1);
}
async function confirm(page:Page,button:string){
  await page.getByRole('button',{name:button,exact:true}).first().click();
  await page.getByRole('dialog').getByRole('button',{name:button,exact:true}).click();
}

test('portada, carrusel y menú del propietario a tamaño de la referencia',async({page})=>{
  await page.setViewportSize({width:978,height:780});
  await login(page,'demo');
  let release!:()=>void;
  const waitForModel=new Promise<void>(resolve=>{release=resolve;});
  // Una imagen genérica servida con HTTP 200 tampoco corresponde al contorno de un blíster.
  await page.route(/.*(JCP14|HYW59|JBY31)\.jpg.*/,async route=>{
    await waitForModel;
    if(route.request().url().includes('JCP14')) await route.fulfill({path:'public/icons/icon-512.png',contentType:'image/png'});
    else await route.abort();
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.mk-hero h1')).toHaveText('La colección & el mercado de los coches a escala');
  await expect(page.locator('.p0 .trio-cap strong')).toHaveText('1997 Toyota Supra');
  await expect(page.locator('.p2 .trio-cap strong')).toContainText('Nissan Skyline');
  await expect(page.locator('.p1 .trio-cap strong')).toContainText('Ferrari F40');
  for (const [pos,sku] of ['JCP14','HYW59','JBY31'].entries()) {
    await expect(page.locator('.p'+pos+' .bl-foto img')).toHaveAttribute('src',new RegExp('(?:/hero/originales/'+sku+'\\.jpg|'+sku+'\\.jpg/revision/latest/scale-to-width-down/760)$'));
  }
  await page.locator('.fe-tools .modo').click();
  await expect(page.locator('.p0 .trio-cap strong')).toContainText('Nissan Skyline');
  await expect(page.locator('.p1 .trio-cap strong')).toContainText('1997 Toyota Supra');
  await expect(page.locator('.p2 .trio-cap strong')).toContainText('Ferrari F40');
  await expect(page.locator('.p0 .trio-hit')).toHaveAttribute('href',/jby31/);
  await page.locator('.fe-tools .modo').click();
  await expect(page.locator('.p0 .trio-hit')).toHaveAttribute('href',/jcp14/);
  await page.locator('.p2 .trio-hit').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.p0 .trio-cap strong')).toContainText('Nissan');
  release();
  await expect(page.locator('.trio-links a')).toHaveCount(3);
  await expect(page.locator('.trio-links')).toContainText('JCP14');
  await expect(page.locator('.trio-links a').nth(1)).toContainText('JBY31');
  await page.locator('.fe-user .um-btn').click();
  await page.locator('.fe-user').getByRole('link',{name:'Administración'}).click();
  await expect(page.locator('main h1')).toContainText('Resumen del mercado');
  await noScroll(page);
  await page.goto('/admin?ver=portada');
  for (const code of ['JBY31','JCP14','HYW59']) {
    const cover=page.locator('.mc-cover').filter({hasText:code});
    await expect(cover.locator('a[target="_blank"]')).toHaveAttribute('href',new RegExp('^https://static\\.wikia\\.nocookie\\.net/hotwheels/images/.+_'+code+'\\.jpg/'));
    await expect(cover.locator('[name=rights]')).not.toBeChecked();
  }
  const firstCover=page.locator('.mc-cover').first();
  await firstCover.locator('[name=rights]').check();
  await firstCover.getByRole('button',{name:'Guardar original'}).click();
  await expect(firstCover.getByRole('alert')).toContainText('No se pudo leer el original');
  await expect(page.locator('.mc-cover [name=remove]')).toHaveCount(0);
});

test('publicar, editar, comprar, cobrar, enviar y recibir con tres cuentas separadas',async({browser,page})=>{
  test.setTimeout(90_000);
  const seller=page;
  await login(seller,'redline_rafa');
  const buyer=await newUser(browser,'jdm_iker');
  const other=await newUser(browser,'garaje_lola');
  await seller.goto('/cuenta#vendedor');
  await seller.locator('[name=country]').selectOption('ES');
  await seller.locator('[name=dispatch]').fill('2');
  await seller.locator('[name=shop_name]').fill('Colección Rioja');
  await seller.getByRole('button',{name:'Guardar perfil de vendedor'}).click();
  await expect(seller).toHaveURL(/payment=saved/);
  await seller.goto('/vender?coche='+car);
  await seller.locator('[name=price]').fill('104');
  await seller.locator('[name=shipping]').fill('5,50');
  await expect(seller.locator('.mc-total dd')).toContainText('97,50');
  await seller.locator('[name=fees]').check();
  await expect(seller.locator('[name=card_condition]')).toBeDisabled();
  await seller.locator('[name=packaging]').selectOption('Blíster');
  await expect(seller.locator('[name=card_condition]')).toHaveValue('');
  await seller.locator('[name=card_condition]').selectOption('Impecable');
  await seller.getByRole('button',{name:'Publicar anuncio'}).click();
  await expect(seller).toHaveURL(/ventas\?ok=pub/);
  const stock=seller.locator('.mc-stock li').first();
  await expect(stock).toContainText('1997 Toyota Supra');
  const listing=await stock.locator('.mc-thumb').getAttribute('href');
  await stock.getByRole('link',{name:'Editar',exact:true}).click();
  await seller.locator('textarea[name=description]').fill('Precintado en su blíster original');
  await seller.locator('[name=fees]').check();
  await seller.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(seller).toHaveURL(/ventas\?ok=edit/);
  await buyer.goto('/mercado?q=JCP14&carton=Impecable&destino=ES&orden=entregado');
  await expect(buyer.locator('.ma-cards .sp-foot').first()).toContainText('109,50');
  await buyer.locator('.ma-cards .sp a').first().click();
  await expect(buyer.locator('.fc-price')).toContainText('109,50');
  await expect(buyer.locator('.fc-go').first()).toHaveAttribute('href','/carrito/caja?l='+listing!.split('/').pop());
  await buyer.goto('/mercado?q=JCP14&carton=Impecable&destino=FR');
  await expect(buyer.locator('.ma-list')).toContainText('No hay anuncios con esos filtros');
  await buyer.goto(listing!);
  await expect(buyer.locator('.fc-buy')).toContainText('Impecable');
  await expect(buyer.locator('.mc-total')).toContainText('109,50');
  await buyer.locator('.cart-btn').click();
  await expect(buyer.locator('.cart-btn')).toContainText('En el carrito');
  await buyer.goto('/carrito');
  await buyer.getByRole('link',{name:'Pasar por caja'}).click();
  await expect(buyer.locator('.cr-total')).toContainText('109,50');
  await buyer.getByRole('button',{name:'Reservar y continuar'}).click();
  await buyer.getByRole('link',{name:'Revisar y pagar'}).click();
  await expect(buyer).toHaveURL(/\/pedido\/\d+$/);
  const order=buyer.url();
  await expect(buyer.locator('.mc-summary')).not.toContainText('Neto estimado');
  expect((await other.goto(order))?.status()).toBe(404);
  expect((await other.goto('/admin'))?.status()).toBe(404);
  expect((await other.goto('/admin/pedido/'+new URL(order).pathname.split('/').pop()))?.status()).toBe(404);
  expect((await other.request.get('/admin/exportar')).status()).toBe(404);
  await buyer.getByRole('button',{name:'Simular pago'}).click();
  await expect(buyer.locator('.mc-status')).toHaveText('Pagado');
  await seller.goto(order);
  await expect(seller.locator('.mc-summary')).toContainText('97,50');
  await seller.getByRole('link',{name:'Registrar envío'}).click();
  await seller.locator('[name=tracking]').fill('Correos · ABC123');
  await confirm(seller,'Lo he enviado');
  await expect(seller.locator('.ch-deal')).toContainText('ABC123');
  await buyer.goto(order);
  await expect(buyer.locator('.mc-lines')).toContainText('ABC123');
  await buyer.getByRole('link',{name:'Confirmar recepción'}).click();
  await confirm(buyer,'Lo he recibido');
  await expect(buyer.locator('.ch-rate')).toBeVisible();
  await buyer.goto('/garaje');
  await expect(buyer.locator('main')).toContainText('1997 Toyota Supra');
  await other.close();await buyer.close();
});

test('dos piezas con un solo porte, pago y seguimiento',async({browser,page})=>{
  test.setTimeout(90_000);
  const seller=page;
  await login(seller,'redline_rafa');
  const buyer=await newUser(browser,'jdm_iker');
  await buyer.setViewportSize({width:390,height:845});
  const listings:string[]=[];
  for (const [model,price,postage] of [[car,'12','3'],['ferrari-f40-competizione-2025-hyw59-rosso-corsa','20','5']]) {
    await seller.goto('/vender?coche='+model);
    await seller.locator('[name=price]').fill(price);
    await seller.locator('[name=shipping]').fill(postage);
    await seller.locator('[name=fees]').check();
    await seller.getByRole('button',{name:'Publicar anuncio'}).click();
    await expect(seller).toHaveURL(/ventas\?ok=pub/);
    const listing=(await seller.locator('.mc-stock .mc-thumb').first().getAttribute('href'))!;
    listings.push(listing);
    await buyer.goto(listing);
    await buyer.locator('.cart-btn').click();
    await expect(buyer.locator('.cart-btn')).toContainText('En el carrito');
  }
  expect(new Set(listings).size).toBe(2);
  await buyer.goto('/carrito/caja');
  await expect(buyer.locator('.cr-total')).toContainText('37,00');
  await buyer.getByRole('button',{name:'Reservar y continuar'}).click();
  await buyer.getByRole('link',{name:'Revisar y pagar'}).click();
  await expect(buyer).toHaveURL(/\/pedido\/\d+$/);
  const order=buyer.url();
  const path=new URL(order).pathname;
  await seller.goto(order);
  await expect(seller.locator('.mc-packing')).toHaveCount(0);
  await buyer.getByRole('button',{name:'Simular pago'}).click();
  await expect(buyer.locator('.mc-status')).toHaveText('Pagado');
  await expect(buyer.locator('.mc-packing')).toHaveCount(0);
  await seller.goto('/pedidos?ver=ventas&estado=preparar');
  await seller.locator('a[href="'+path+'"]').click();
  await expect(seller.locator('.mc-lines li')).toHaveCount(2);
  await seller.getByRole('button',{name:'Registrar envío conjunto'}).click();
  const popup=seller.getByRole('dialog');
  await popup.locator('[name=tracking]').fill('Correos · MCC-1289');
  await popup.getByRole('button',{name:'Registrar envío conjunto'}).click();
  await expect(seller.getByRole('status').filter({hasText:'Seguimiento guardado'})).toBeVisible();
  await expect(seller.locator('.mc-packing')).toHaveCount(0);
  await buyer.goto('/pedidos?estado=enviados');
  await noScroll(buyer);
  await buyer.locator('a[href="'+path+'"]').click();
  await expect(buyer.locator('.mc-lines li').filter({hasText:'MCC-1289'})).toHaveCount(2);
  await noScroll(buyer);
  await buyer.close();
});

test('estado de cartón, destino y coste total eligen la oferta correcta de un mismo modelo', async({browser,page})=>{
  test.setTimeout(60_000);
  const localSeller=await newUser(browser,'sth_hunter');
  const globalSeller=await newUser(browser,'garaje_lola');
  await local(page);
  async function publish(seller:Page,price:string,shipping:string,domestic:string){
    await seller.goto('/cuenta#vendedor');
    await seller.locator('[name=country]').selectOption('ES');
    await seller.getByRole('button',{name:'Guardar perfil de vendedor'}).click();
    await expect(seller).toHaveURL(/payment=saved/);
    await seller.goto('/vender?coche='+car);
    await seller.locator('[name=price]').fill(price);
    await seller.locator('[name=shipping]').fill(shipping);
    await seller.locator('[name=domestic]').selectOption(domestic);
    await seller.locator('[name=packaging]').selectOption('Blíster');
    await seller.locator('[name=card_condition]').selectOption('Doblado');
    await seller.locator('[name=fees]').check();
    await seller.getByRole('button',{name:'Publicar anuncio'}).click();
    await expect(seller).toHaveURL(/ventas\?ok=pub/);
    return (await seller.locator('.mc-stock .mc-thumb').first().getAttribute('href'))!.split('/').pop();
  }
  const localId=await publish(localSeller,'20','12','ES');
  const globalId=await publish(globalSeller,'24','0','');
  const url='/mercado?carton=Doblado&q=JCP14&destino=ES';
  await page.goto(url);
  const buy=page.locator('.ma-cards .sp-buy').first();
  await expect(buy).toHaveAttribute('href','/carrito/caja?l='+localId);
  await page.locator('.ma-form [name=orden]').selectOption('entregado');
  await expect(buy).toHaveAttribute('href','/carrito/caja?l='+globalId);
  await expect(page.locator('.ma-cards .sp-foot').first()).toContainText('24,00');
  await page.locator('.ma-cards .sp a').first().click();
  await expect(page.locator('.offers li')).toHaveCount(2);
  await expect(page.locator('.fc-go').first()).toHaveAttribute('href','/carrito/caja?l='+globalId);
  await page.goto(url.replace('ES','MX'));
  await expect(buy).toHaveAttribute('href','/carrito/caja?l='+globalId);
  await localSeller.goto(url);
  await expect(localSeller.locator('.ma-cards .sp-price').first()).toContainText('24,00');
  await localSeller.close(); await globalSeller.close();
});

test('la tienda profesional aparece en el directorio sin necesidad de suscripción',async({page})=>{
  await local(page);
  await page.goto('/registro');
  await page.locator('select[name=interest]').selectOption('tienda');
  await page.locator('input[name=username]').fill('coleccion_local');
  await page.locator('input[name=password]').fill('prueba-registro-local');
  await page.locator('input[name=terms]').check();
  await page.getByRole('button',{name:'Crear mi garaje'}).click();
  await expect(page).toHaveURL(/cuenta#vendedor/);
  await expect(page.locator('[name=seller_type][value=tienda]')).toBeChecked();
  await page.locator('[name=country]').selectOption('IT');
  await page.locator('[name=shop_name]').fill('La Miniatura Roma');
  await page.getByRole('button',{name:'Guardar perfil de vendedor'}).click();
  await expect(page).toHaveURL(/payment=saved/);
  await page.goto('/usuarios?tiendas=1&pais=IT&q=Roma');
  await expect(page.locator('.people')).toContainText('La Miniatura Roma');
  await page.locator('.people .person').click();
  await expect(page.locator('main')).toContainText('Italia');
  await page.goto('/planes');
  await expect(page.locator('.mc-plan.current h2')).toHaveText('Gratis');
  expect((await page.goto('/admin'))?.status()).toBe(404);
});

test('los permisos de exportación dependen del plan activo',async({page})=>{
  await login(page,'vintage_paco');
  const get=async(path:string)=>(await page.request.get(path)).status();
  expect(await get('/ventas/exportar')).toBe(403);
  await page.goto('/planes');
  await page.getByRole('button',{name:'Probar Premium'}).click();
  await expect(page.locator('.mc-plan.current h2')).toHaveText('Premium');
  expect(await get('/ventas/exportar')).toBe(200);
  expect(await get('/ventas/exportar?tipo=inventario')).toBe(403);
  await page.getByRole('button',{name:'Probar Tienda'}).click();
  await expect(page.locator('.mc-plan.current h2')).toHaveText('Tienda');
  const inventory=await page.request.get('/ventas/exportar?tipo=inventario');
  expect(inventory.status()).toBe(200);
  expect(await inventory.text()).toContain('Modelo');
  await page.getByRole('button',{name:'Probar Gratis'}).click();
  await expect(page.locator('.mc-plan.current h2')).toHaveText('Gratis');
});

test('el comparador distingue tres tramos y traduce las pantallas de compra y administración',async({page})=>{
  await login(page,'demo');
  await page.context().addCookies([{url:base,name:'lang',value:'en'}]);
  await page.goto('/planes');
  await expect(page.locator('main h1')).toHaveText('Plans and fees');
  for(const [amount,plan] of [['250','Free'],['350','Premium'],['500','Shop']]){
    await page.locator('#volume').fill(amount);
    await expect(page.locator('.mc-comparison .mc-summary h2')).toHaveText(plan);
  }
  await page.goto('/admin');
  await expect(page.locator('main h1')).toHaveText('Market overview');
  await expect(page.locator('main')).toContainText('Gross fees');
  await page.goto('/mercado?destino=ES');
  await expect(page.locator('.ma-on')).toContainText('Shipping to Spain');
  await page.goto('/pedidos');
  await expect(page.locator('main h1')).toHaveText('My orders');
  await page.goto('/cuenta');
  await expect(page.locator('#vendedor')).toContainText('Seller profile');
});

test('el equipo puede conciliar una venta y distinguir las comisiones aún pendientes',async({page})=>{
  await login(page,'demo');
  await page.goto('/admin?ver=pedidos&estado=paid');
  const open=page.locator('a[href^="/admin/pedido/"]').first();
  await open.click();
  await expect(page.locator('.mc-summary')).toContainText('Comisiones cobradas tras devoluciones');
  await expect(page.locator('.mc-summary')).toContainText('Neto estimado del vendedor');
  await expect(page.locator('.mc-admin')).toContainText('Pago confirmado');
  await expect(page.locator('.mc-admin a[aria-current=page]')).toHaveText('Pedidos');
  await page.setViewportSize({width:390,height:840});
  await noScroll(page);
  await page.goto('/admin?ver=pedidos&estado=ready');
  await page.locator('a[href^="/admin/pedido/"]').first().click();
  await expect(page.locator('.mc-admin')).toContainText('Este pedido no ha generado comisiones cobradas.');
  await expect(page.locator('.mc-summary')).not.toContainText('Neto estimado del vendedor');
  await noScroll(page);
});

test('el administrador publica una tarifa y queda constancia',async({page})=>{
  await login(page,'demo');
  const invalid=await page.request.get('/admin/exportar?mes=2025-13');
  expect(invalid.status()).toBe(400);
  const fees=await page.request.get('/admin/exportar');
  expect(fees.status()).toBe(200);
  expect(await fees.text()).toContain('Comisiones después de devoluciones');
  await page.goto('/admin?ver=tarifas');
  await page.locator('input[name=buyer]').fill('4.5');
  await page.locator('input[name=note]').fill('Cambio de la primera tarifa');
  await page.locator('input[name=confirm]').check();
  await page.getByRole('button',{name:'Actualizar tarifas'}).click();
  await expect(page.getByRole('status').filter({hasText:'Cambios guardados'})).toBeVisible();
  await page.goto('/admin?ver=registro');
  await expect(page.locator('main')).toContainText('Cambio de la primera tarifa');
  await page.goto('/planes');
  await expect(page.locator('.mc-example')).toContainText('104,50');
});

test('móvil, modo oscuro y escritorio sin desbordamiento',async({page})=>{
  test.setTimeout(90_000);
  await login(page,'demo');
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const width of [390,978]){
    await page.setViewportSize({width,height:800});
    await page.emulateMedia({colorScheme:width===390?'dark':'light'});
    for(const path of ['/','/admin','/admin?ver=usuarios','/admin?ver=portada','/admin?ver=anuncios','/admin?ver=tarifas','/admin?ver=pedidos','/planes','/ventas','/vender?coche='+car,'/cuenta','/pedidos','/mercado','/usuarios','/registro','/coche/'+car,'/u/demo']){
      const r=await page.goto(path);
      expect(r?.status(),path).toBe(200);
      await noScroll(page);
      if (['/admin','/pedidos','/ventas','/planes'].includes(path)) {
        const panel=page.locator('.mcc-commerce');
        const contrast=await panel.evaluate(el=>{
          // Calcula el fondo efectivo para detectar una regla heredada de otra portada, incluso si es transparente.
          const luminance=(rgb:string)=>{
            const [r,g,b]=rgb.match(/[\d.]+/g)!.slice(0,3).map(n=>Number(n)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
            return .2126*r+.7152*g+.0722*b;
          };
          const result:number[]=[];
          for (const text of [el,...el.querySelectorAll('.mc-nav a,.mc-history-row,.mc-plan h2,.muted')]) {
            let outer:Element|null=text;
            while(outer && getComputedStyle(outer).backgroundColor==='rgba(0, 0, 0, 0)') outer=outer.parentElement;
            const bg=outer?luminance(getComputedStyle(outer).backgroundColor):1;
            const fg=luminance(getComputedStyle(text).color);
            result.push((Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05));
          }
          return {night:document.documentElement.classList.contains('noche'),min:Math.min(...result)};
        });
        expect(contrast.night,path).toBe(width===390);
        expect(contrast.min,'Contraste de '+path+' a '+width+' px').toBeGreaterThanOrEqual(4.5);
      }
    }
  }
  expect(errors).toEqual([]);
});

// La prueba solo escribe en la base temporal que crea scripts/test-web.mjs.
// La captura del navegador sirve para probar el transporte del JPEG. No contiene fotografías del catálogo.
test('portada en local, privacidad de EXIF y retirada de la copia por el propietario',async({page})=>{
  const {cleanJpeg}=await import('../../lib/escaner.mjs');
  const sku='JBY31';
  const id='nissan-skyline-gt-r-bnr34-2025-jby31-silver';
  await page.setViewportSize({width:542,height:822});
  await page.setContent('<html lang="es"><body>Prueba de integración local · JPEG del navegador</body></html>');
  const jpeg=await page.screenshot({type:'jpeg'});
  // APP1 con un IFD TIFF little-endian. La etiqueta 0x010f identifica al fabricante de la cámara.
  const maker=Buffer.from('CAMARA-QA-PRIVADA\0','ascii');
  const exif=Buffer.from('45786966000049492a000800000001000f010200000000001a00000000000000','hex');
  exif.writeUInt32LE(maker.length,20);
  const marker=Buffer.from([255,225,0,0]);
  marker.writeUInt16BE(exif.length+maker.length+2,2);
  const sample=Buffer.concat([jpeg.subarray(0,2),marker,exif,maker,jpeg.subarray(2)]);
  const scan=cleanJpeg(sample);
  expect(scan?.width).toBe(542);
  expect(scan?.height).toBe(822);
  expect(scan?.jpeg.includes(maker)).toBe(false);
  expect(scan?.jpeg.includes('Exif')).toBe(false);
  const upload={name:'prueba.jpg',mimeType:'image/jpeg',buffer:sample};
  await page.setViewportSize({width:1230,height:900});
  await login(page,'demo');
  await page.goto('/admin?ver=portada');
  const block=page.locator('.mc-cover').filter({hasText:sku});
  const save=block.getByRole('button',{name:'Guardar original'});
  await block.locator('summary').click();
  await block.locator('[name=photo]').setInputFiles(upload);
  await save.click();
  await expect(block.locator('[name=rights]')).not.toBeChecked();
  await expect(block.locator('[name=remove]')).toHaveCount(0);
  await block.locator('[name=rights]').check();
  await save.click();
  await expect(block.locator('[name=remove]')).toHaveCount(1);
  const saved=await block.locator('img').getAttribute('src');
  expect(saved).toMatch(/^\/foto\/portada\/JBY31\?v=./);
  const result=await page.request.get(saved!);
  expect(result.headers()['content-type']).toBe('image/jpeg');
  const bytes=await result.body();
  expect(bytes.includes(maker)).toBe(false);
  expect(bytes.includes('Exif')).toBe(false);
  expect(bytes.equals(jpeg)).toBe(true);
  await page.context().addCookies([{url:base,name:'modo',value:'noche'}]);
  await page.setViewportSize({width:1563,height:765});
  await page.goto('/');
  await noScroll(page);
  const front=page.locator('.p0 .bl-giro[data-loaded="1"]');
  await expect(front.locator('.bl-foto img')).toHaveAttribute('src',saved!);
  await expect(front.locator('.bl-coche')).toHaveCount(16);
  await page.locator('.p0 .trio-hit').click();
  await expect(page).toHaveURL(base+'/coche/'+id);
  await expect(page.locator('.fc-stage img').first()).toHaveAttribute('src',saved!);
  await page.locator('a.offer-photo').first().click();
  await expect(page.locator('main img[src^="/foto/portada/JBY31"]').first()).toHaveAttribute('src',saved!);
  await page.goto('/mercado?q=JBY31');
  await expect(page.locator('.sp-img img').first()).toHaveAttribute('src',saved!);
  await page.goto('/admin?ver=portada');
  await block.locator('[name=rights]').check();
  await block.getByRole('button',{name:'Retirar copia'}).click();
  await expect(block.locator('[name=remove]')).toHaveCount(0);
  expect((await page.request.get(saved!)).status()).toBe(404);
});
