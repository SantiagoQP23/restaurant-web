// Copied from fast-serve-app core/transactions/models/payment-proof.model.ts (decision 9 of plans/completar-web.md). Keep in step.
export enum PaymentProofStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export interface PaymentProof {
  id: number;
  transactionId: number;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: PaymentProofStatus;
  rejectionReason?: string;
  notes?: string;
  uploadedBy: {
    id: string;
    person: {
      firstName: string;
      lastName: string;
    };
  };
  reviewedBy?: {
    id: string;
    person: {
      firstName: string;
      lastName: string;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}
