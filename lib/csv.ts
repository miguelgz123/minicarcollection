type Value=string|number|null|undefined;

/** CSV para hojas de cálculo. Los textos de usuarios y de catálogo siempre son texto. */
export function downloadCsv(name:string,locale:string,head:string[],rows:Value[][]) {
  const es=locale==='es';
  const sep=es?';':',';
  const cell=(v:Value)=>{
    if (v==null) return '';
    if (typeof v==='number') return es?String(v).replace('.',','):String(v);
    const s=/^\s*[=+\-@\t\r]/.test(v)?"'"+v:v;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  const csv='\uFEFF'+[head,...rows].map(r=>r.map(cell).join(sep)).join('\r\n')+'\r\n';
  return new Response(csv,{headers:{
    'Content-Type':'text/csv; charset=utf-8',
    'Content-Disposition':'attachment; filename="'+name+'-'+new Date().toISOString().slice(0,10)+'.csv"',
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
  }});
}
