export function Arrow({ color, chevron, back }: { color: string; chevron?: boolean; back?: boolean }) {
  return <svg aria-hidden="true" viewBox={chevron ? '0 0 8 14' : '0 0 26 12'}
    width={chevron ? 8 : 19} height={chevron ? 12 : 9} fill="none" stroke={color}
    strokeWidth={chevron ? 1.6 : 1.5} strokeLinecap="round" strokeLinejoin="round"
    style={{ flexShrink: 0, transform: back ? 'rotate(180deg)' : undefined }}>
    <path d={chevron ? 'm1.5 1.5 5 5.5-5 5.5' : 'M1 6h23M19.5 1.5 24 6l-4.5 4.5'} />
  </svg>;
}
