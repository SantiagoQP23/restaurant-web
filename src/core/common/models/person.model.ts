// Copied from fast-serve-app core/common/models/person.model.ts (decision 9 of plans/completar-web.md). Keep in step.
export enum TypeIdentification {
  CEDULA = "CEDULA",
  RUC = "RUC",
}

export interface Identification {
  id: string;
  type: TypeIdentification;
  num: string;
}

export interface CreateIdentification {
  type: TypeIdentification;
  num: string;
}

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  identification: Identification;
  numPhone?: string;
}
