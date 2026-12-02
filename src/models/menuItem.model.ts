import { Document, model, Schema } from 'mongoose';

export type DietType = 'veg' | 'non-veg' | 'egg' | 'beverage';

export interface MenuVariant {
  label: string;
  aliases: string[];
  price: number;
  isDefault?: boolean;
}

export interface MenuItem {
  name: string;
  category: string;
  dietType: DietType;
  aliases: string[];
  variants: MenuVariant[];
  popularity: number;
  isAvailable: boolean;
}

export type MenuItemDocument = MenuItem & Document;

const menuVariantSchema = new Schema<MenuVariant>(
  {
    label: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] },
    price: { type: Number, required: true, min: 0 },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false },
);

const menuItemSchema = new Schema<MenuItemDocument>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    dietType: {
      type: String,
      enum: ['veg', 'non-veg', 'egg', 'beverage'],
      required: true,
    },
    aliases: {
      type: [String],
      default: [],
      index: true,
    },
    variants: {
      type: [menuVariantSchema],
      required: true,
      validate: [(v: MenuVariant[]) => v.length > 0, 'At least one price variant is required'],
    },
    popularity: {
      type: Number,
      default: 0,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'menu_items',
  },
);

menuItemSchema.index({ category: 1, isAvailable: 1 });

const menuItemModel = model<MenuItemDocument>('MenuItem', menuItemSchema);

export default menuItemModel;
