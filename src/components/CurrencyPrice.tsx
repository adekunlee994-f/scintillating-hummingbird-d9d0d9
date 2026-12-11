import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type RatesResponse = { rates?: Record<string, number> }
type GeoResponse = { currency?: string }
type CurrencyState = { currency:string; setCurrency:(value:string)=>void; rates:Record<string,number>; ready:boolean }
let ratesPromise: Promise<Record<string, number>> | undefined
let countryPromise: Promise<string> | undefined
const CurrencyContext=createContext<CurrencyState|null>(null)
const currencyOptions = ['NGN','USD','GBP','EUR','CAD','AUD','GHS','KES','ZAR','INR','AED','SAR','XOF','XAF','JPY','CNY']
const currencyNames: Record<string,string> = {NGN:'Nigerian Naira',USD:'US Dollar',GBP:'British Pound',EUR:'Euro',CAD:'Canadian Dollar',AUD:'Australian Dollar',GHS:'Ghanaian Cedi',KES:'Kenyan Shilling',ZAR:'South African Rand',INR:'Indian Rupee',AED:'UAE Dirham',SAR:'Saudi Riyal',XOF:'West African CFA Franc',XAF:'Central African CFA Franc',JPY:'Japanese Yen',CNY:'Chinese Yuan'}
function getRates(){if(!ratesPromise)ratesPromise=fetch('https://open.er-api.com/v6/latest/NGN').then(r=>{if(!r.ok)throw new Error('Exchange rate request failed');return r.json() as Promise<RatesResponse>}).then(d=>d.rates||{}).catch(()=>({}));return ratesPromise}
function getCountryCurrency(){if(!countryPromise)countryPromise=fetch('https://ipapi.co/json/').then(r=>{if(!r.ok)throw new Error('Country lookup failed');return r.json() as Promise<GeoResponse>}).then(d=>d.currency||'NGN').catch(()=>'NGN');return countryPromise}
export function CurrencyProvider({children}:{children:ReactNode}){
 const [currency,setCurrency]=useState('NGN');const [rates,setRates]=useState<Record<string,number>>({});const [ready,setReady]=useState(false);const [manual,setManual]=useState(false)
 useEffect(()=>{let active=true;Promise.all([getCountryCurrency(),getRates()]).then(([detected,exchange])=>{if(!active)return;setRates(exchange);if(!manual&&currencyOptions.includes(detected))setCurrency(detected);setReady(true)});return()=>{active=false}},[manual])
 const chooseCurrency=(value:string)=>{setManual(true);setCurrency(value)}
 return <CurrencyContext.Provider value={{currency,setCurrency:chooseCurrency,rates,ready}}>{children}</CurrencyContext.Provider>
}
export function CurrencySelector(){const state=useContext(CurrencyContext);if(!state)return null;return <select aria-label="Display course fees in currency" value={state.currency} onChange={e=>state.setCurrency(e.target.value)}>{currencyOptions.map(code=><option value={code} key={code}>{code} · {currencyNames[code]}</option>)}</select>}
export function CurrencyPrice({feeText}:{feeText:string}){
 const state=useContext(CurrencyContext);const amountMatch=feeText.match(/₦\s*([\d,]+(?:\.\d+)?)/);const amount=Number(amountMatch?.[1]?.replace(/,/g,''));const currency=state?.currency||'NGN';const rate=currency==='NGN'?1:state?.rates[currency];const converted=rate&&amount?amount*rate:null
 const formatted=converted===null?null:new Intl.NumberFormat('en',{style:'currency',currency,maximumFractionDigits:currency==='NGN'?0:2}).format(converted)
 return <div className="currency-price"><strong>{formatted||feeText}</strong>{currency!=='NGN'&&<small>Original fee: {feeText}</small>}{currency!=='NGN'&&<small>Estimated conversion · rates updated daily</small>}{state&&!state.ready&&<small>Checking local currency…</small>}</div>
}
