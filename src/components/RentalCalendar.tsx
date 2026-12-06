import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

type DatePair={depart:string;returnDate:string}
export default function RentalCalendar({dates,onChange}:{dates:DatePair;onChange:(dates:DatePair)=>void}){
  const [field,setField]=useState<keyof DatePair>('depart')
  const [month,setMonth]=useState(()=>new Date(dates.depart.slice(0,7)+'-01T12:00:00Z'))
  const year=month.getUTCFullYear(),m=month.getUTCMonth()
  function choose(day:string){
    if(field==='depart'){
      onChange({depart:day,returnDate:dates.returnDate>day?dates.returnDate:''})
      setField('returnDate')
    }else if(day>dates.depart){onChange({...dates,returnDate:day});setField('depart')}
  }
  return <div className="rr-calendar">
    <div className="rr-calendar-inputs">{(['depart','returnDate'] as const).map(key=><label key={key} data-active={key===field}>{key==='depart'?'Check-in':'Check-out'}<input type="date" required value={dates[key]} onFocus={()=>setField(key)} onChange={e=>{
      const next=e.target.value;onChange({...dates,[key]:next});if(next)setMonth(new Date(next.slice(0,7)+'-01T12:00:00Z'))
    }}/></label>)}</div>
    <div className="rr-calendar-months">{[0,1].map(offset=>{
      const first=new Date(Date.UTC(year,m+offset,1,12))
      const count=new Date(Date.UTC(year,m+offset+1,0)).getUTCDate()
      return <section className="rr-calendar-month" key={offset}>
        <div className="rr-month">
          {offset===0&&<button type="button" aria-label="Previous month" onClick={()=>setMonth(new Date(Date.UTC(year,m-1,1,12)))}><ChevronLeft size={16}/></button>}
          <strong>{first.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</strong>
          <button type="button" className={'rr-next-month month-'+offset} aria-label="Next month" onClick={()=>setMonth(new Date(Date.UTC(year,m+1,1,12)))}><ChevronRight size={16}/></button>
        </div>
        <div className="rr-days" role="group" aria-label={field==='depart'?'Choose check-in':'Choose check-out'}>
          {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=><span key={d}>{d}</span>)}
          {Array.from({length:first.getUTCDay()},(_,i)=><i key={'blank'+i}/>)}
          {Array.from({length:count},(_,i)=>{
            const day=new Date(Date.UTC(year,m+offset,i+1,12)).toISOString().slice(0,10)
            return <button type="button" key={day} aria-label={day} aria-pressed={day===dates.depart||day===dates.returnDate} disabled={field==='returnDate'&&day<=dates.depart} data-inside={day>dates.depart&&day<dates.returnDate} onClick={()=>choose(day)}>{i+1}</button>
          })}
        </div>
      </section>
    })}</div>
  </div>
}
