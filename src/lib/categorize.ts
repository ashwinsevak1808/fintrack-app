import { CatId } from '../types';

// Best guess of a category from the merchant / payee text. Only a starting point: the review
// screen lets you change each one before saving.
const OUT_RULES: [RegExp, CatId][] = [
  [/\b(netflix|spotify|prime ?video|amazon ?prime|hotstar|jiocinema|sony ?liv|zee5|youtube ?premium|apple\.com|itunes|google ?play|icloud|google ?one|chatgpt|openai|subscription|membership)/i, 'subscriptions'],
  [/\b(swiggy|zomato|eatsure|domino|pizza|mcdonald|kfc|burger|starbucks|cafe|caf[eé]|restaurant|hotel|dhaba|bakery|chai|biryani|food|eat)/i, 'dining'],
  [/\b(petrol|diesel|fuel|hpcl|bpcl|iocl|indian ?oil|bharat ?petro|hp ?petrol|shell|nayara|cng)/i, 'fuel'],
  [/\b(uber|ola|rapido|irctc|indigo|air ?india|vistara|akasa|spicejet|makemytrip|goibibo|cleartrip|redbus|yatra|metro|railway|toll|parking)/i, 'travel'],
  [/\b(rent|landlord|nobroker|housing|maintenance|society)\b/i, 'rent'],
  [/\b(emi|loan|bajaj ?fin|home ?credit|nach|ecs|hdfc ?ltd|lic\b|insurance|policy|premium)\b/i, 'emi'],
  [/\b(zerodha|groww|upstox|kuvera|coin|indian clearing|iccl|nse|bse|mutual ?fund|sip|nps|ppf|smallcase|paytm ?money|angel ?one|dhan|etmoney|mf\b)/i, 'invest'],
  [/\b(electric|bescom|msedcl|tata ?power|adani|torrent|bses|power|water|gas|indane|bharat ?gas|hp ?gas|broadband|fiber|fibre|act ?fibernet|airtel|jio|vodafone|vi\b|bsnl|recharge|dth|tata ?play|dish ?tv|postpaid|prepaid|bill ?pay|bbps|fastag|municipal|property ?tax)/i, 'utility'],
  [/\b(hospital|pharma|medic|apollo|clinic|doctor|diagnostic|lab|1mg|netmeds|pharmeasy|practo|health)/i, 'health'],
  [/\b(school|tuition|fees|college|university|course|udemy|coursera|byju|unacademy|book)/i, 'education'],
  [/\b(grocer|bigbasket|blinkit|zepto|instamart|dmart|reliance ?fresh|more ?retail|milk|kirana|supermarket|vegetable|fruits|nature'?s ?basket|jiomart)/i, 'groceries'],
  [/\b(bookmyshow|pvr|inox|cinema|movie|game|steam|playstation|concert|event)/i, 'entertainment'],
  [/\b(salon|spa|parlour|parlor|barber|urban ?company|grooming|nykaa)/i, 'personal'],
  [/\b(amazon|flipkart|myntra|ajio|meesho|nykaa ?fashion|tatacliq|croma|reliance ?digital|decathlon|ikea|lifestyle|westside|zara|h&m|mall|store|shop|mart)/i, 'shopping'],
];
const IN_RULES: [RegExp, CatId][] = [
  [/\b(salary|sal\b|payroll|wages|stipend)/i, 'salary'],
  [/\b(refund|reversal|reversed|cashback|chargeback)/i, 'refund'],
  [/\b(interest|int\.? ?cr|int ?paid|dividend)/i, 'interest'],
  [/\b(invoice|client|consult|freelanc|gst|business)/i, 'business'],
];

export function guessCat(dir: 'in' | 'out', text: string): CatId {
  const rules = dir === 'in' ? IN_RULES : OUT_RULES;
  return rules.find(([re]) => re.test(text))?.[1] ?? 'other';
}

// "AMAZON PAY INDIA PRIVATE LI" → "Amazon Pay India"; "swiggy.stores@axb" → "Swiggy".
export function prettyName(raw: string): string {
  let s = raw.trim();
  if (/@/.test(s)) {
    s = s.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b(stores?|payments?|pay|upi|in|rzp|razorpay|merchant|paytm|q?r)\b/gi, '').replace(/\d{4,}/g, '').trim() || s.split('@')[0];
  }
  s = s.replace(/\b(pvt|private|ltd|limited|llp|india ?pvt|li|lim|privat|priv)\.?\b/gi, '').replace(/[*_]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  s = s.replace(/[\s.,-]+$/, '');
  if (!s) return raw.trim();
  return s.length > 3 && s === s.toUpperCase() || s === s.toLowerCase()
    ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase())
    : s;
}
