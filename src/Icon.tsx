import type {ReactNode} from 'react';
const drawings={
 undo:<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v2"/>,
 redo:<path d="m15 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v2"/>,
 orbit:<><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="18" cy="6.7" r="2.4" fill="currentColor" stroke="none"/></>,
 layers:<><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
 pattern:<><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="9" cy="18" r="2" fill="white"/></>,
 pens:<><path d="m15 4 5 5M4 20l1.2-5.2L15.8 4.2a2.1 2.1 0 0 1 3 3L8.2 17.8 4 20Z"/><path d="m5.2 14.8 3 3"/></>,
 project:<path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3V7Z"/>,
 export:<><path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/></>,
 save:<><path d="M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8"/></>,
 pan:<><path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6c0 4-2 6-6 6h-1c-2 0-3-1-4-2l-4-5a1.7 1.7 0 0 1 2.5-2L10 14"/></>,
 move:<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>,
 minus:<path d="M5 12h14"/>,plus:<path d="M12 5v14M5 12h14"/>,
 fit:<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>,
 play:<path d="m8 5 11 7-11 7V5Z" fill="currentColor" stroke="none"/>,
 pause:<path d="M8 5v14M16 5v14" strokeWidth="3"/>,
 restart:<><path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6"/></>,
 close:<path d="m6 6 12 12M6 18 18 6"/>,
 expand:<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>,
 collapse:<path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5"/>,
 eye:<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
 eyeOff:<><path d="m3 3 18 18M10 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.4 4.3M6.3 6.3A20 20 0 0 0 2 12s3.5 7 10 7a12 12 0 0 0 5.7-1.4M10 10a3 3 0 0 0 4 4"/></>,
 copy:<><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v13h5"/></>,
 up:<path d="m6 14 6-6 6 6"/>,down:<path d="m6 10 6 6 6-6"/>,
 trash:<><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/></>,
 grip:<><circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/></>,
 check:<path d="m5 12 4 4L19 6"/>,
 circle:<circle cx="12" cy="12" r="8"/>,oval:<ellipse cx="12" cy="12" rx="9" ry="6"/>,
 square:<rect x="4" y="4" width="16" height="16" rx="2"/>,rectangle:<rect x="3" y="6" width="18" height="12" rx="2"/>,
 triangle:<path d="m12 3 10 18H2L12 3Z"/>,polygon:<path d="m12 3 8 4v10l-8 4-8-4V7l8-4Z"/>,
 star:<path d="m12 2 3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1L12 2Z"/>,
 flower:<path d="M12 7c-6-10-12 0-5 5-10 6 0 12 5 5 6 10 12 0 5-5 10-6 0-12-5-5Z"/>
} satisfies Record<string,ReactNode>;
export type IconName=keyof typeof drawings;
export function Icon({name,size=20}:{name:IconName;size?:number}){
 return <svg className="ui-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{drawings[name]}</svg>;
}
