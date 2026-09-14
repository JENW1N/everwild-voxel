// Normalize uploaded skin sheets before sending the small, validated PNG to the server.
export const MAX_SKIN_FILE_BYTES = 5 * 1024 * 1024;
export const LEGACY_FACES = [[4,16,4,4,20,48],[8,16,4,4,24,48],[0,20,4,12,24,52],[4,20,4,12,20,52],[8,20,4,12,16,52],[12,20,4,12,28,52],[44,16,4,4,36,48],[48,16,4,4,40,48],[40,20,4,12,40,52],[44,20,4,12,36,52],[48,20,4,12,32,52],[52,20,4,12,44,52]];
const outerRegions = [[32,0,32,16],[0,32,56,16],[0,48,16,16],[48,48,16,16]];
const baseRegions = [[0,0,32,16],[0,16,64,16],[16,48,32,16]];
export async function inspectSkin(file) {
  if (!file || !file.size) throw Error('Choose a PNG or JPG skin file.');
  if (file.size > MAX_SKIN_FILE_BYTES) throw Error('Choose a skin file smaller than 5 MB.');
  const bytes = new Uint8Array(await file.slice(0,32).arrayBuffer());
  const png = [137,80,78,71,13,10,26,10].every((value,i)=>bytes[i]===value);
  const jpeg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  if (!png && !jpeg) throw Error('Choose a PNG or JPG skin file. Renaming another file will not convert it.');
  return {format:jpeg?'jpeg':'png',outerLayer:!jpeg};
}
async function decode(file) {
  try {
    if (typeof createImageBitmap === 'function') return await createImageBitmap(file, {imageOrientation:'none'});
    const url=URL.createObjectURL(file),image=new Image();
    try { await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});return image; }
    finally {URL.revokeObjectURL(url);}
  } catch {throw Error('This image could not be opened. Download the original PNG or JPG skin and try again.');}
}
export async function normalizeSkin(file, options={}) {
  const info=await inspectSkin(file),bitmap=await decode(file);
  try {
    const width=bitmap.width||bitmap.naturalWidth,height=bitmap.height||bitmap.naturalHeight;
    if (width<64 || width>1024 || width%64 || (height!==width && height!==width/2)) {
      throw Error('Use a skin sheet: 64×64 or 64×32, or a larger multiple up to 1024 pixels wide. Photos and character screenshots are not skin sheets.');
    }
    const legacy=height===width/2,canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(bitmap,0,0,64,legacy?32:64);
    if (legacy) for (const [sx,sy,w,h,dx,dy] of LEGACY_FACES) {
      c.save();c.translate(dx+w,dy);c.scale(-1,1);c.drawImage(canvas,sx,sy,w,h,0,0,w,h);c.restore();
    }
    // JPEG has no transparency: its unused outer-layer pixels would hide the face and clothes.
    if (!(options.outerLayer ?? info.outerLayer)) for (const rect of outerRegions) c.clearRect(...rect);
    const pixels=c.getImageData(0,0,64,64);
    for (const [x,y,w,h] of baseRegions) for(let py=y;py<y+h;py++) for(let px=x;px<x+w;px++) pixels.data[(py*64+px)*4+3]=255;
    c.putImageData(pixels,0,0);
    const normalized=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if (!normalized || normalized.size>65536) throw Error('The skin could not be prepared. Try exporting it as a 64×64 PNG.');
    return normalized;
  } finally {bitmap.close?.();}
}
