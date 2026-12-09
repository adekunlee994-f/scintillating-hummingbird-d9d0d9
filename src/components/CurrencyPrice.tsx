import { useEffect, useState } from 'react'

type RatesResponse = { rates?: Record<string, number> }
type GeoResponse = { currency?: string; country_name?: string }
let ratesPromise: Promise<Record<string, number>> | undefined
let countryPromise: Promise<string> | undefined
const currencyOptions = ['NGN','USD','GBP','EUR','CAD','AUD','GHS','KES','ZAR','INR','AED','SAR','XOF','XAF','JPY','CNY']
const currencyNames: Record<string,string> = {NGN:'Nigerian Naira',USD:'US Dollar',GBP:'British Pound',EUR:'Euro',CAD:'Canadian Dollar',AUD:'Australian Dollar',GHS:'Ghanaian Cedi',KES:'Kenyan Shilling',ZAR:'South African Rand',INR:'Indian Rupee',AED:'UAE Dirham',SAR:'Saudi Riyal',XOF:'West African CFA Franc',XAF:'Central African CFA Franc',JPY:'Japanese Yen',CNY:'Chinese Yuan'}
function getRates(){if(!ratesPromise)ratesPromise=fetch('https://open.er-api.com/v6/latest/NGN').then(r=>{if(!r.ok)throw new Error('Exchange rate request failed');return r.json() as Promise<RatesResponse>}).then(d=>d.rates||{}).catch(()=>({}));return ratesPromise}
function getCountryCurrency(){if(!countryPromise)countryPromise=fetch('https://ipapi.co/json/').then(r=>{if(!r.ok)throw new Error('Country lookup failed');return r.json() as Promise<GeoResponse>}).then(d=>d.currency||'NGN').catch(()=>'NGN');return countryPromise}
export function CurrencyPrice({feeText}:{feeText:string}){
 const amountMatch=feeText.match(/₦\\s*([\\d,]+(?:\\.\\d+)?)/);const amount=Number(amountMatch?.[1]?.replace(/,/g,''));const [currency,setCurrency]=useState('NGN');const [rates,setRates]=useState<Record<string,number>>({});const [ready,setReady]=useState(false);const [manual,setManual]=useState(false)
 useEffect(()=>{let active=true;Promise.all([getCountryCurrency(),getRates()]).then(([detected,exchange])=>{if(!active)return;setRates(exchange);if(!manual&&currencyOptions.includes(detected))setCurrency(detected);setReady(true)});return()=>{active=false}},[manual])
 const rate=currency==='NGN'?1:rates[currency];const converted=rate&&amount?amount*rate:null
 const formatted=converted===null?null:new Intl.NumberFormat('en',{style:'currency',currency,maximumFractionDigits:currency==='NGN'?0:2}).format(converted)
 return <div className="currency-price"><strong>{formatted||feeText}</strong>{currency!=='NGN'&&<small>Original fee: {feeText}</small>}<select aria-label="Display course fee in currency" value={currency} onChange={e=>{setManual(true);setCurrency(e.target.value)}}>{currencyOptions.map(code=><option value={code} key={code}>{code} · {currencyNames[code]}</option>)}</select>{currency!=='NGN'&&<small>Estimated conversion · exchange rates update daily</small>}{!ready&&<small>Checking local currency…</small>}</div>
}
