export const money = cents => (cents / 100).toLocaleString('pt-BR', {style:'currency',currency:'BRL'});
export const pixPrice = cents => Math.round(cents * 95 / 100);
export function installments(total, count) {
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({length:count}, (_, i) => base + Number(i < remainder));
}
export function planLabel(total,count) {
  const parts = installments(total,count);
  if(parts[0]===parts.at(-1)) return count+'× de '+money(parts[0]);
  const firstCount=total%count;
  return firstCount+'× de '+money(parts[0])+' + '+(count-firstCount)+'× de '+money(parts.at(-1));
}
