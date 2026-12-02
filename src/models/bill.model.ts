import { Document, model, Schema, Types } from 'mongoose';

export interface BillLineItem {
  menuItemId?: Types.ObjectId;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Bill {
  invoiceNumber: string;
  items: BillLineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  discountRate: number;
  discountAmount: number;
  grandTotal: number;
  rawTranscript?: string;
  status: 'CONFIRMED' | 'CANCELLED';
}

export type BillDocument = Bill & Document;

const billLineItemSchema = new Schema<BillLineItem>(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: false },
    name: { type: String, required: true, trim: true },
    variantLabel: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.5 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const billSchema = new Schema<BillDocument>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    items: {
      type: [billLineItemSchema],
      required: true,
      validate: [(v: BillLineItem[]) => v.length > 0, 'Bill must have at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0.05, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    discountRate: { type: Number, default: 0, min: 0, max: 1 },
    discountAmount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    rawTranscript: { type: String, default: '' },
    status: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED'],
      default: 'CONFIRMED',
    },
  },
  {
    timestamps: true,
    collection: 'bills',
  },
);

const billModel = model<BillDocument>('Bill', billSchema);

export default billModel;
