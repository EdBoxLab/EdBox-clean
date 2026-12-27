import type { ReactNode, SVGProps } from 'react';

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

const draw = (paint: ReactNode, ink: string) => {
  const Icon = ({ size = 22, ...props }: IconProps) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      {paint && <g fill="currentColor" stroke="none" opacity="0.22">{paint}</g>}
      <path d={ink} />
    </svg>
  );
  return Icon;
};

export const IslandIcon = draw(<><path d="M12 3C7 3 4.6 6.2 5.4 9.4C6 12 9 13 12 13S18.2 12 18.8 9.2C19.4 6 17 3 12 3Z" /><path d="M2 18L12 15L22 18L18 22H6Z" /></>, 'M12 3C7.4 2.8 4.6 6 5.3 9.2C6 12.2 9 13 12 12.9C15.4 12.9 18.2 12 18.8 9C19.3 5.8 16.8 3.1 12 3M12.1 8.5C12 11.5 12 14 12.1 16.4M2.6 18.6C6 16.4 9 16 12.2 16.2C15.6 16.2 18.8 17 21.4 18.6');
export const KitIcon = draw(<path d="M5 4C9 3 11 4 12.5 5.5V20.5C10.5 19 8 18.6 5 19.4Z" />, 'M12.2 5.6C10 3.9 7 3.5 3.8 4.4L4 18.8C7 18 9.8 18.3 12.2 20.2C14.4 18.3 17.2 18 20.2 18.8L20 4.4C17 3.5 14.4 3.9 12.2 5.6ZM12.2 5.6V20.2');
export const GenieMark = ({ size = 22, ...props }: IconProps) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden {...props}>
    <path d="M12.4 1.6C13.8 6.2 20.2 9.2 20.4 15.2C20.4 19.8 16.6 22.6 12 22.6S3.4 19.8 3.6 15C3.9 9.8 10.6 7.2 12.4 1.6Z" fill="currentColor" />
    <ellipse cx="9.4" cy="15.8" rx="3.2" ry="3.7" fill="#fff" opacity="0.85" />
  </svg>
);
export const BackIcon = draw(null, 'M20 12.1C15 11.8 9.6 12.2 4.4 12M10.4 5.6C8.6 8 6.6 10.2 4.2 12C6.6 13.8 8.7 16 10.4 18.4');
export const UpIcon = draw(null, 'M12 20C12.2 15 11.8 9.6 12 4.6M5.6 10.6C8 8.8 10.2 6.8 12 4.4C13.8 6.8 16 8.9 18.4 10.6');
export const CloseIcon = draw(null, 'M5.6 5.8C10 10 14 14.2 18.4 18.4M18.2 5.6C14 10 10 14 5.8 18.2');
export const PlusIcon = draw(null, 'M12 4.4C12.2 9.5 11.9 14.5 12 19.6M4.4 12C9.5 11.8 14.5 12.2 19.6 12');
export const BinIcon = draw(<path d="M6 8H18L17 21H7Z" />, 'M3.8 7C9 6.6 15 6.7 20.2 7M6 7.2C6.3 12 6.6 16.4 7.2 20.6C10.4 21 13.6 21 16.8 20.6C17.4 16.4 17.7 12 18 7.2M9 6.6C9 4.4 10 3.4 12 3.4S15 4.4 15 6.6');
export const ClipIcon = draw(null, 'M19.6 11.2L11.8 18.8C9.6 20.8 6.6 20.6 4.9 18.8C3.2 16.9 3.4 14.2 5.2 12.4L13 4.9C14.4 3.6 16.4 3.7 17.6 4.9C18.8 6.2 18.7 8 17.4 9.3L9.8 16.6C9.1 17.2 8.1 17.2 7.5 16.6C6.9 15.9 7 15 7.6 14.4L14.4 7.9');
export const ChatsIcon = draw(<path d="M3 5H16V14H9L5 17V14H3Z" />, 'M3.4 4.8C7.4 4 11.6 4 15.8 4.8C16.6 7.6 16.6 10.6 15.8 13.4C13.4 13.9 11.2 14 9 13.9L5.4 16.8L5.5 13.6L3.4 13.2C2.6 10.4 2.6 7.6 3.4 4.8ZM19 8.4C20 8.5 20.4 8.7 20.7 8.9C21.4 11.4 21.4 14 20.7 16.6L18.8 17L18.9 20L15.4 17.4C13.8 17.5 12.4 17.4 11 17.2');
export const NewIcon = draw(null, 'M12.4 4.4C9.6 4.3 7 4.4 4.6 4.8C4 9.4 4 14.4 4.6 19.2C9.4 19.8 14.4 19.8 19.2 19.2C19.6 16.6 19.7 14 19.6 11.6M18.6 3.8L20.2 5.4L12.4 13.4L9.8 14.2L10.6 11.6Z');
export const PencilIcon = draw(<path d="M15 5L19 9L9 19L4.5 20L5.5 15.5Z" />, 'M15.6 4.4L19.6 8.4L8.6 19.2L4.2 20L5 15.4ZM13 7.2L16.8 11');
export const EraserIcon = draw(<path d="M4 14L9 9L15 15L10 20H8Z" />, 'M9.2 8.8L14.4 3.8C16.8 5.6 18.8 7.6 20.4 10L10.6 19.8L7.4 19.6C6 18.4 4.8 17 3.6 15ZM9.2 8.8C11.2 10.6 13.2 12.8 15 15.2M10.6 19.8C14 20.1 17 20.1 20.2 19.8');
export const NotesIcon = draw(<path d="M5 4H15L19 8V20H5Z" />, 'M14.4 3.8C11 3.6 8 3.7 5 4.2C4.5 9.4 4.5 14.8 5 20C9.6 20.5 14.4 20.5 19 20C19.4 16.2 19.5 12.2 19.2 8.4ZM14.4 3.8L14.6 8.2L19.2 8.4');
export const CodeIcon = draw(null, 'M8.2 6.4C6.4 8.6 4.6 10.4 2.8 12C4.6 13.6 6.4 15.4 8.2 17.6M15.8 6.4C17.6 8.6 19.4 10.4 21.2 12C19.4 13.6 17.6 15.4 15.8 17.6M13.6 4.6L10.4 19.4');
export const CourseIcon = draw(<path d="M12 4L22 9L12 14L2 9Z" />, 'M12 4.2L21.8 9L12 13.8L2.2 9ZM6.2 11.2L6.4 16.6C9.8 19.4 14.2 19.4 17.6 16.6L17.8 11.2M21.6 9.4L21.4 15');
export const MicIcon = draw(<rect x="8.5" y="3" width="7" height="11" rx="3.5" />, 'M12 2.8C9.8 2.8 8.7 4.2 8.7 6.4V10.4C8.7 12.6 9.9 14 12 14S15.3 12.6 15.3 10.4V6.4C15.3 4.2 14.2 2.8 12 2.8ZM5.2 11C5.4 15 8 17.4 12 17.4S18.6 15 18.8 11M12 17.6V21.2');
export const StopIcon = ({ size = 16 }: IconProps) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d="M4 4.4C9.4 3.8 14.6 3.8 20 4.4C20.4 9.6 20.4 14.6 19.8 19.8C14.6 20.4 9.4 20.4 4.2 19.8C3.7 14.6 3.6 9.6 4 4.4Z" fill="currentColor" /></svg>;
export const EyeIcon = draw(<circle cx="12" cy="12" r="3.6" />, 'M2.4 12.2C5 8 8.2 5.8 12 5.8S19 8 21.6 12.2C19 16.2 15.8 18.2 12 18.2S5 16.2 2.4 12.2ZM12 8.8C9.9 8.8 8.8 10.2 8.8 12S9.9 15.2 12 15.2S15.2 13.8 15.2 12S14.1 8.8 12 8.8Z');
export const EyeOffIcon = draw(null, 'M2.6 10C5.2 13.8 8.4 15.6 12 15.6S18.8 13.8 21.4 10M5.4 13.4L3.6 16M9.6 15.4L8.8 18.4M14.4 15.4L15.2 18.4M18.6 13.4L20.4 16');
