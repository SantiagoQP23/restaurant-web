import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type { Table } from "@/shared/models/table.model";
import type { TableArea } from "../models/table-area.model";
import { useTables } from "../hooks/useTables";

const NO_AREA = "none";

/** Inner form, mounted fresh each time the dialog opens. */
const TableForm = ({
  table,
  areas,
  defaultAreaId,
  blockedDeactivate,
  onDone,
}: {
  table: Table | null;
  areas: TableArea[];
  defaultAreaId: string | null;
  blockedDeactivate: boolean;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const { createTable, updateTable } = useTables();
  const [name, setName] = useState(table?.name ?? "");
  const [description, setDescription] = useState(table?.description ?? "");
  const [chairs, setChairs] = useState(String(table?.chairs ?? 4));
  const [areaId, setAreaId] = useState<string>(
    (table ? table.areaId : defaultAreaId) ?? NO_AREA,
  );
  const [isActive, setIsActive] = useState(table?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const pending = createTable.isPending || updateTable.isPending;

  const submit = async () => {
    const chairsNumber = Number(chairs);
    if (!name.trim())
      return setError(t("tables.settings.validations.nameRequired"));
    if (name.trim().length > 60)
      return setError(t("tables.settings.validations.nameMaxLength"));
    if (!Number.isInteger(chairsNumber) || chairsNumber < 1)
      return setError(t("tables.settings.validations.chairsInvalid"));
    const data = {
      name: name.trim(),
      description: description.trim(),
      chairs: chairsNumber,
      areaId: areaId === NO_AREA ? null : areaId,
    };
    try {
      if (table)
        await updateTable.mutateAsync({ id: table.id, ...data, isActive });
      else await createTable.mutateAsync(data);
      onDone();
    } catch {
      // toast shown by the mutation
    }
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="table-name">{t("tables.settings.fields.name")}</Label>
        <Input
          id="table-name"
          autoFocus
          value={name}
          placeholder={t("tables.settings.placeholders.name")}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label htmlFor="table-chairs">
            {t("tables.settings.fields.chairs")}
          </Label>
          <Input
            id="table-chairs"
            type="number"
            min="1"
            step="1"
            value={chairs}
            onChange={(event) => setChairs(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label>{t("tables.areas.field")}</Label>
          <Select value={areaId} onValueChange={setAreaId}>
            <SelectTrigger aria-label={t("tables.areas.field")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_AREA}>
                {t("tables.areas.noArea")}
              </SelectItem>
              {areas.map((area) => (
                <SelectItem key={area.id} value={area.id}>
                  {area.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="table-description">
          {t("tables.settings.fields.description")}
        </Label>
        <Input
          id="table-description"
          value={description}
          placeholder={t("tables.settings.placeholders.description")}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      {table && (
        <div className="grid gap-1">
          <label className="flex items-center justify-between gap-3 text-sm font-medium">
            {t("tables.settings.fields.isActive")}
            <Switch
              checked={isActive}
              disabled={blockedDeactivate && isActive}
              onCheckedChange={setIsActive}
            />
          </label>
          {blockedDeactivate && (
            <p className="text-xs text-muted-foreground">
              {t("tables.settings.blocked.message.deactivate")}
            </p>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("tables.settings.cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {table ? t("tables.settings.save") : t("tables.settings.createTable")}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const TableFormDialog = ({
  open,
  table,
  areas,
  defaultAreaId = null,
  blockedDeactivate = false,
  onOpenChange,
}: {
  open: boolean;
  table: Table | null;
  areas: TableArea[];
  defaultAreaId?: string | null;
  blockedDeactivate?: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {table
              ? t("tables.settings.editTable")
              : t("tables.settings.newTable")}
          </DialogTitle>
          <DialogDescription>{t("tables.settings.subtitle")}</DialogDescription>
        </DialogHeader>
        {open && (
          <TableForm
            table={table}
            areas={areas}
            defaultAreaId={defaultAreaId}
            blockedDeactivate={blockedDeactivate}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

const AreaForm = ({
  area,
  onSave,
  pending,
  onDone,
}: {
  area: TableArea | null;
  onSave: (name: string) => Promise<unknown>;
  pending: boolean;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState(area?.name ?? "");
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim()) return toast.error(t("tables.areas.nameRequired"));
        if (name.trim().length > 50)
          return toast.error(t("tables.areas.nameMaxLength"));
        try {
          await onSave(name.trim());
          onDone();
        } catch {
          // toast shown by the mutation
        }
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="area-name">{t("tables.areas.name")}</Label>
        <Input
          id="area-name"
          autoFocus
          value={name}
          placeholder={t("tables.areas.namePlaceholder")}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("tables.areas.cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {area ? t("tables.areas.save") : t("tables.areas.create")}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const AreaFormDialog = ({
  open,
  area,
  pending,
  onSave,
  onOpenChange,
}: {
  open: boolean;
  area: TableArea | null;
  pending: boolean;
  onSave: (name: string) => Promise<unknown>;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {area ? t("tables.areas.editArea") : t("tables.areas.newArea")}
          </DialogTitle>
          <DialogDescription>
            {t("tables.areas.manageDescription")}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <AreaForm
            area={area}
            pending={pending}
            onSave={onSave}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
