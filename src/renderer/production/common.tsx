import { Film } from "lucide-react";
import type { ReactNode } from "react";
import type {
  Production,
  ProductionFormat,
  ProductionInput,
  ProductionShot,
} from "../../shared/production";
import { useLanguage } from "../i18n";
import { MediaThumb } from "../studio/Primitives";
export interface EditorProps {
  doc: Production;
  input: ProductionInput;
  change: (input: ProductionInput) => void;
  busy: boolean;
}
export const formatNames: Record<ProductionFormat, [string, string]> = {
  reel: ["ریلز", "Reel"],
  story: ["استوری", "Story"],
  post: ["پست", "Post"],
  youtube: ["یوتیوب", "YouTube"],
  short: ["یوتیوب شورت", "YouTube Short"],
};
export const formatRatio: Record<ProductionFormat, string> = {
  reel: "9:16",
  story: "9:16",
  post: "4:5",
  youtube: "16:9",
  short: "9:16",
};
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="p-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function ShotThumb({ shot }: { shot: ProductionShot }) {
  if (shot.sourceKind === "production-output") return <span className="p-derived-thumb" aria-label="Project output"><Film size={24}/></span>;
  return (
    <MediaThumb
      playable={false}
      asset={{
        assetId: shot.assetId,
        folderId: shot.folderId,
        availability: "unknown",
        mediaKind: "video",
        duration: null,
      }}
    />
  );
}
export function useCopy() {
  const { text: t } = useLanguage();
  return t;
}
export function secondsLabel(seconds: number) {
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0")}`;
}
