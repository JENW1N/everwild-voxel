// Original CC0 skins by isaiah658. See assets/skins/CREDITS.md.
export const SKIN_PRESETS = [
  {id:'adventurer',name:'Adventurer'},
  {id:'knight',name:'Knight'},
  {id:'robot',name:'Robot'},
  {id:'ranger',name:'Ranger'},
  {id:'arctic',name:'Aviator'},
  {id:'royal',name:'Royal'},
  {id:'scientist',name:'Scientist'},
  {id:'farmer',name:'Farmer'},
].map(s=>({...s,url:'./assets/skins/'+s.id+'.png'}));
export const SKIN_ALIASES = {classic:'adventurer',herobrine:'robot',ember:'knight',violet:'royal'};
export const presetSkin = id => SKIN_PRESETS.find(s=>s.id===(SKIN_ALIASES[id]||id));
export const skinName = id => presetSkin(id)?.name || 'Custom skin';
