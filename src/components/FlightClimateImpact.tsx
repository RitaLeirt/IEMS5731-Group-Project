import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Info, X } from 'lucide-react';
import { compareEmissions, legEmissions } from '../../shared/flight-emissions.mjs';
import type { Leg } from '../services/api';
import './flight-climate.css';

const warming = {
  low: {label:'Low', dots:1},
  medium: {label:'Medium', dots:2},
  high: {label:'High', dots:3},
} as const;

export default function FlightClimateImpact({leg}: {leg: Leg}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const estimate = legEmissions(leg);
  const comparison = compareEmissions(estimate, leg.typicalEmissionsKg);
  const potential = leg.contrailWarmingPotential && warming[leg.contrailWarmingPotential];
  const amount = estimate === null ? 'Estimate unavailable' : Math.round(estimate).toLocaleString('en-US') + ' kg CO2e';
  const percentage = comparison && (comparison.percent > 0 ? '+' : '') + comparison.percent + '% emissions';

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = trigger.current;
    const popover = panel.current;
    if (!anchor || !popover) return;
    const position = () => {
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      const rect = anchor.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > viewportHeight) {
        setOpen(false);
        return;
      }
      const margin = 12;
      const left = Math.max(margin, Math.min(rect.left + rect.width / 2 - popover.offsetWidth / 2,
        viewportWidth - popover.offsetWidth - margin));
      const height = popover.offsetHeight;
      const below = rect.bottom + 8;
      const above = rect.top - height - 8;
      const top = below + height <= viewportHeight - margin ? below : above >= margin ? above
        : Math.max(margin, viewportHeight - height - margin);
      popover.style.left = left + 'px';
      popover.style.top = top + 'px';
    };
    const outside = (event:PointerEvent) => {
      if (event.target instanceof Node && !anchor.contains(event.target) && !popover.contains(event.target)) setOpen(false);
    };
    const escape = (event:KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      anchor.focus({preventScroll:true});
    };
    position();
    close.current?.focus({preventScroll:true});
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  if (estimate === null && !potential) return <span className="flight-emissions-missing" aria-label="Emissions estimate unavailable">—</span>;
  return <>
    <span className="flight-emissions-amount">{estimate === null ? '—' : amount}</span>
    <span className="flight-climate-inline">
      {comparison && <small className="flight-emissions-comparison" data-level={comparison.level}>
        {comparison.level === 'typical' ? 'Avg emissions' : percentage}
      </small>}
      <button type="button" className="flight-climate-trigger" ref={trigger} aria-label="Climate impact factors"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(value => !value)}><Info size={16} aria-hidden="true"/></button>
    </span>
    {open && createPortal(
      <section id={id} className="flight-climate-panel" ref={panel} role="dialog" aria-labelledby={id + '-title'}>
        <header>
          <h2 id={id + '-title'}>Climate impact factors</h2>
          <button type="button" ref={close} aria-label="Close climate impact factors" onClick={() => {
            setOpen(false);
            trigger.current?.focus({preventScroll:true});
          }}><X size={20} aria-hidden="true"/></button>
        </header>
        <dl>
          <div className="flight-climate-metric">
            <dt>Emissions</dt>
            <dd data-level={comparison?.level}>
              <strong>{amount}</strong>
              {comparison && comparison.level !== 'typical' &&
                <span>{Math.abs(comparison.percent)}% {comparison.level === 'lower' ? 'lower' : 'higher'} than typical</span>}
            </dd>
          </div>
        </dl>
        <p className="flight-climate-explanation">Estimated greenhouse gas emissions for one passenger in the selected cabin, shown in kilograms of CO₂ equivalent.</p>
        <dl>
          <div className="flight-climate-metric">
            <dt>Contrail warming potential</dt>
            <dd data-level={leg.contrailWarmingPotential}>
              <strong>{potential?.label ?? 'Estimate unavailable'}</strong>
              {potential && <span className="flight-climate-dots" aria-hidden="true">
                {[1,2,3].map(dot => <i key={dot} data-active={dot <= potential.dots}/>)}
              </span>}
            </dd>
          </div>
        </dl>
        <p className="flight-climate-explanation">Contrails are clouds that form behind aircraft. Some persist and trap heat.</p>
        <footer>
          <small>Simulated estimates for this demo</small>
          {leg.emissionsBaseline && <small>
            Typical emissions: {leg.emissionsBaseline.referenceYear} simulated route history · {leg.emissionsBaseline.sampleSize} samples
          </small>}
          <a href="https://support.google.com/travel/answer/11116147?hl=en" target="_blank" rel="noreferrer">
            Learn more about climate impact <ExternalLink size={15} aria-hidden="true"/>
          </a>
        </footer>
      </section>, document.body)}
  </>;
}
