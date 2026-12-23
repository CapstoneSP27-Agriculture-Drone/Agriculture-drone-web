import type { AirframeLayout } from './model';

const ANGLES: Record<AirframeLayout, number[]> = {
  'quad-coaxial': [45, 135, 225, 315],
  quad: [45, 135, 225, 315],
  hexa: [30, 90, 150, 210, 270, 330],
};

/** Hình drone nhìn từ trên xuống, đúng số tay của từng loại khung. Khung cánh kép có hai vòng ở mỗi tay. */
export function DroneGlyph({ layout }: { layout: AirframeLayout }) {
  const rotor = layout === 'hexa' ? 6.5 : 8;
  return (
    <svg className="glyph" viewBox="0 0 48 48" aria-hidden="true">
      {ANGLES[layout].map((deg) => {
        const x = 24 + 15 * Math.sin((deg * Math.PI) / 180);
        const y = 24 - 15 * Math.cos((deg * Math.PI) / 180);
        return (
          <g key={deg}>
            <line x1="24" y1="24" x2={x} y2={y} />
            <circle cx={x} cy={y} r={rotor} />
            {layout === 'quad-coaxial' && <circle cx={x} cy={y} r={rotor - 3.5} />}
          </g>
        );
      })}
      <rect x="19" y="17" width="10" height="14" rx="3.5" />
    </svg>
  );
}
