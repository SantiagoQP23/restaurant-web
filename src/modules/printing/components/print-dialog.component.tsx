import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Printer } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { usePrintSettingsStore } from "../store/print-settings.store";

/** The ticket at paper width, in a receipt-like monospace font. */
export const Paper = ({
  width,
  children,
}: {
  width: number;
  children: ReactNode;
}) => (
  <div
    className="bg-white font-mono text-[12px] leading-snug text-black"
    style={{ width: `${width}mm`, padding: "3mm" }}
  >
    {children}
  </div>
);

/**
 * Vista previa + "Imprimir": the browser's print dialog gets only the
 * ticket (see .print-root in index.css), sized for 58 or 80 mm paper.
 * `onPrinted` runs once the print dialog closes.
 */
export const PrintDialog = ({
  open,
  title,
  description,
  onClose,
  onPrinted,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onPrinted?: () => void;
  children: ReactNode;
}) => {
  const { t } = useTranslation();
  const { paperWidth, setPaperWidth } = usePrintSettingsStore();
  const [printing, setPrinting] = useState(false);

  const print = () => {
    setPrinting(true);
    // Let the portal render before the (blocking) print dialog opens.
    requestAnimationFrame(() => {
      window.print();
      setPrinting(false);
      onPrinted?.();
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ?? t("printWeb.hint")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("printWeb.paper")}</span>
          {([58, 80] as const).map((width) => (
            <Chip
              key={width}
              selected={paperWidth === width}
              onClick={() => setPaperWidth(width)}
            >
              {width} mm
            </Chip>
          ))}
        </div>
        <div className="max-h-[55vh] overflow-auto rounded-md border bg-muted p-3">
          <div className="mx-auto w-fit shadow-sm">
            <Paper width={paperWidth}>{children}</Paper>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("appCommon.actions.cancel")}
          </Button>
          <Button onClick={print} disabled={printing}>
            <Printer data-icon="inline-start" />
            {t("bills.print.printButton")}
          </Button>
        </DialogFooter>
      </DialogContent>
      {open &&
        createPortal(
          <div className="print-root">
            <style>{`@page { size: ${paperWidth}mm auto; }`}</style>
            <Paper width={paperWidth}>{children}</Paper>
          </div>,
          document.body,
        )}
    </Dialog>
  );
};
