'use client';

import { useState } from 'react';
import { fitsBlister } from '@/lib/blister.mjs';
import { saveCover } from '@/app/admin/actions';
import { useI18n } from '@/components/i18n';
import { SubmitButton } from '@/components/client';

export function CoverControl({code,version,source,url,contourHeight}:{code:string;version:string;source:string;url:string;contourHeight:number}) {
  const {t}=useI18n();
  const original=url.replace(/\/scale-to-width-down\/760$/,'');
  const [preview,setPreview]=useState<string|null>(source);
  function tryOriginal(){
    setPreview(preview===original?null:original);
  }
  function checkPreview(el:HTMLImageElement) {
    if(!fitsBlister(el.naturalWidth,el.naturalHeight,contourHeight)) tryOriginal();
  }
  const [message,setMessage]=useState('');
  async function submit(data:FormData) {
    setMessage('');
    const file=data.get('photo');
    if (!data.has('remove') && (!(file instanceof Blob) || !file.size)) {
      for(const src of preview===original?[original]:[url,original]) {
        try {
          const response=await fetch(src,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
          if(!response.ok || !response.headers.get('content-type')?.startsWith('image/')) continue;
          const image=await response.blob();
          if(!image.size) continue;
          data.set('photo',image,code+'.jpg');
          break;
        } catch { /* La misma fotografía también se sirve a tamaño original. */ }
      }
      if(!(data.get('photo') as File|null)?.size) {
        setMessage(t('No se pudo leer el original. Abre el enlace y selecciona el archivo en tu dispositivo.'));
        return;
      }
    }
    const photo=data.get('photo');
    if (photo instanceof Blob && photo.size>900000) {
      setMessage(t('La foto supera los 900 kB.'));
      return;
    }
    await saveCover(data);
  }
  return <>
    <div className="mc-cover-image">{!preview ? <p>{t('Foto no disponible')}</p>:
      <img key={preview} src={preview} alt={code} referrerPolicy="no-referrer" onError={tryOriginal} onLoad={e=>checkPreview(e.currentTarget)}
        ref={el=>{if(el?.complete)checkPreview(el)}}/>}</div>
    <a href={original} target="_blank" rel="noreferrer">{t('Abrir la foto de la wiki')} ↗</a>
    <form action={submit} className="form-col">
      <input type="hidden" name="version" value={version}/>
      <input type="hidden" name="code" value={code}/>
      {!version && <details>
        <summary>{t('Elegir archivo original')}</summary>
        <input aria-label={t('Elegir archivo original')+' · '+code} name="photo" type="file" accept="image/jpeg,image/png,image/webp"/>
      </details>}
      <label className="check"><input type="checkbox" name="rights" required value="1"/>
        <span>{version?t('Quiero retirar la copia y usar el enlace de la wiki.'):
          t('Confirmo que es el original {code} y tenemos permiso para mostrarlo y guardarlo.',{code})}</span>
      </label>
      {version && <input name="remove" type="hidden" value="1"/>}
      {message && <p role="alert" className="flash err">{message}</p>}
      <SubmitButton className="btn ghost" pendingText={t('Guardando…')}>{version?t('Retirar copia'):t('Guardar original')}</SubmitButton>
    </form>
  </>;
}
