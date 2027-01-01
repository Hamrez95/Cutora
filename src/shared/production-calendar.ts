import type { Production } from "./production";

const escapeText = (s:string) => s.replace(/\\/g,"\\\\").replace(/\r\n|\r|\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");
function fold(line:string) {
  const parts:string[]=[];
  let part="", bytes=0;
  for(const char of line) {
    const size=new TextEncoder().encode(char).length;
    if(bytes+size>75) {parts.push(part);part=" ";bytes=1;}
    part+=char;bytes+=size;
  }
  parts.push(part);
  return parts.join("\r\n");
}
/** Calendar interchange only; importing an event does not publish content. */
export function productionCalendarFile(doc:Production):string {
  if(!doc.schedule || doc.schedule.packageVersion!==doc.packageVersion)
    throw new Error("اول زمان انتشار نسخهٔ فعلی رو ثبت کن.");
  const stamp=(s:string)=>new Date(s).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
  const lines=[
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Cutora//Release Planner//FA","CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",`UID:cutora-${doc.id}-v${doc.packageVersion}@cutora.local`,
    "DTSTAMP:"+stamp(doc.updatedAt),"DTSTART:"+stamp(doc.schedule.at),
    "SUMMARY:"+escapeText(doc.input.title),
    "DESCRIPTION:"+escapeText([doc.input.channel,doc.input.caption,doc.input.hashtags].filter(Boolean).join("\n\n")),
    "STATUS:CONFIRMED","END:VEVENT","END:VCALENDAR"
  ];
  return lines.map(fold).join("\r\n")+"\r\n";
}
