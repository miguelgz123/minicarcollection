// Las tres siluetas se trazaron a 542 píxeles de ancho. Si la wiki sirve un icono de error
// o una foto apaisada con HTTP 200, no se debe proyectar sobre la silueta del cartón.
/** @param {number} width @param {number} height @param {number} contourHeight */
export const fitsBlister=(width,height,contourHeight)=>
  width>=500 && Math.abs(height/width-contourHeight/542)<=0.025;
