import Ionicons from '@expo/vector-icons/Ionicons';

export function Arrow({ color, chevron, back }: { color: string; chevron?: boolean; back?: boolean }) {
  return <Ionicons aria-hidden name={back ? 'arrow-back' : chevron ? 'chevron-forward' : 'arrow-forward'} size={19} color={color} />;
}
