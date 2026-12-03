/**
 * Petu: PreServe's chubby, always-hungry food buddy (powered by Gemini).
 * Wide round body, puffed cheeks, double chin and a tongue licking its lips.
 * Drawn on a 48px grid so it stays readable from 16px up.
 */
export function PetuIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      {/* chubby body, wider than tall */}
      <ellipse cx="24" cy="26.5" rx="21.5" ry="19.5" fill="#E9A825" />
      {/* round belly */}
      <ellipse cx="24" cy="38" rx="11" ry="6.5" fill="#F6CD6B" />
      {/* happy closed eyes */}
      <path d="M13.5 19q3.2-3.8 6.4 0" fill="none" stroke="#1A1F3D" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M28.1 19q3.2-3.8 6.4 0" fill="none" stroke="#1A1F3D" strokeWidth="2.6" strokeLinecap="round" />
      {/* puffed cheeks */}
      <circle cx="10.5" cy="25.5" r="4.2" fill="#E8775A" opacity=".8" />
      <circle cx="37.5" cy="25.5" r="4.2" fill="#E8775A" opacity=".8" />
      {/* grin */}
      <path d="M17.5 24.5q6.5 6.5 13 0z" fill="#1A1F3D" />
      {/* tongue licking the corner of the lips */}
      <ellipse cx="30.6" cy="26.6" rx="2.6" ry="2.2" fill="#E8775A" transform="rotate(-25 30.6 26.6)" />
      {/* double chin */}
      <path d="M18.5 31.5q5.5 2.8 11 0" fill="none" stroke="#C98A12" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
