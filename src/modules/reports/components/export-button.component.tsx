import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

export const ExportButton = ({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) => {
  const { t } = useTranslation();
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={disabled}>
      <Download data-icon="inline-start" />
      {t("common.exportCsv")}
    </Button>
  );
};
