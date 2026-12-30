const zone='Asia/Kolkata';
export const istDate=new Intl.DateTimeFormat('en-IN',{timeZone:zone,day:'2-digit',month:'short',year:'numeric'});
export const istTime=new Intl.DateTimeFormat('en-IN',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function isIsoDate(value:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const [y,m,d]=value.split('-').map(Number);
  if(y<1||y>9999||m<1||m>12||d<1||d>31)return false;
  const date=new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;
}
export function dateLabel(value:string){const d=new Date(value);return Number.isNaN(d.valueOf())?'—':istDate.format(d)}
export function timeLabel(value:string){const d=new Date(value);return Number.isNaN(d.valueOf())?'—':istTime.format(d)}
const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function istInput(value:string|Date){const date=new Date(value);if(Number.isNaN(date.valueOf()))return '';const p=Object.fromEntries(parts.formatToParts(date).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute}
export function todayIST(now:Date|number=new Date()){return istInput(new Date(now)).slice(0,10)}
export function upcomingCursor(now:number=Date.now()){return new Date(now).toISOString()}
export function inputToIso(value:string){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new Error('Choose a date and time.');const d=new Date(value+':00+05:30');if(Number.isNaN(d.valueOf())||istInput(d)!==value)throw new Error('Choose a valid IST date and time.');return d.toISOString()}
export const money=(amount:number|null|undefined)=>typeof amount!=='number'||!Number.isFinite(amount)?'—':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(amount);
