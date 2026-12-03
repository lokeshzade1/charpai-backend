import { NextFunction, Request, Response } from 'express';
import { HttpException } from '@exceptions/HttpException';
import billModel, { BillLineItem } from '@models/bill.model';
import menuItemModel from '@models/menuItem.model';
import { learnMenuAlias, matchVoiceOrder } from '@services/menuMatch.service';
import { transcribeAudio } from '@services/voice.service';
import { logger } from '@utils/logger';

class VoiceController {
  public transcribeVoice = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = Array.isArray(req.files) ? req.files : undefined;
      const uploadedFile = req.file || files?.[0];

      if (!uploadedFile || !uploadedFile.buffer) {
        throw new HttpException(400, 'Audio file is required (send multipart/form-data with an audio file)');
      }

      const language = typeof req.body?.language === 'string' && req.body.language.trim() ? req.body.language.trim() : undefined;
      const task = req.body?.task === 'translate' ? 'translate' : 'transcribe';
      const directMode = req.body?.directMode !== 'false' && req.body?.directMode !== false;

      const transcription = await transcribeAudio(uploadedFile.buffer, { language, task });
      const matchResult = await matchVoiceOrder(transcription.text, 0.05, directMode);

      logger.info(
        `Voice transcribed (${transcription.durationSeconds}s): "${transcription.text}" -> matched: [${matchResult.matchedItems
          .map(i => `${i.quantity}x ${i.name}`)
          .join(', ')}], pending: ${matchResult.pendingConfirmations.length}`,
      );

      res.status(200).json({
        success: transcription.success,
        text: transcription.text,
        durationSeconds: transcription.durationSeconds,
        matchedItems: matchResult.matchedItems,
        pendingConfirmations: matchResult.pendingConfirmations,
        billPreview: matchResult.billPreview,
      });
    } catch (error) {
      next(error);
    }
  };

  public matchTextOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!text) {
        throw new HttpException(400, 'Field "text" is required');
      }

      const directMode = req.body?.directMode !== false;
      const matchResult = await matchVoiceOrder(text, 0.05, directMode);
      res.status(200).json({
        success: true,
        ...matchResult,
      });
    } catch (error) {
      next(error);
    }
  };

  public getMenu = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const items = await menuItemModel.find({ isAvailable: true }).sort({ category: 1, name: 1 }).lean();
      res.status(200).json({ success: true, count: items.length, items });
    } catch (error) {
      next(error);
    }
  };

  public confirmAlias = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { menuItemId, spokenAlias } = req.body || {};
      if (!menuItemId || !spokenAlias) {
        throw new HttpException(400, '"menuItemId" and "spokenAlias" are required');
      }

      const updated = await learnMenuAlias(String(menuItemId), String(spokenAlias));
      if (!updated) {
        throw new HttpException(404, 'Menu item not found');
      }

      res.status(200).json({ success: true, item: updated });
    } catch (error) {
      next(error);
    }
  };

  public createBill = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (requestedItems.length === 0) {
        throw new HttpException(400, 'At least one item is required to save a bill');
      }

      const taxRate = typeof req.body?.taxRate === 'number' ? req.body.taxRate : 0.05;
      const discountRate = typeof req.body?.discountRate === 'number' ? Math.min(Math.max(req.body.discountRate, 0), 1) : 0;
      const rawTranscript = typeof req.body?.rawTranscript === 'string' ? req.body.rawTranscript : '';

      const menuIds = requestedItems.map((i: any) => i.menuItemId).filter(Boolean);
      const dbMenuItems = await menuItemModel.find({ _id: { $in: menuIds } }).lean();
      const menuMap = new Map(dbMenuItems.map(doc => [doc._id.toString(), doc]));

      const billItems: BillLineItem[] = [];

      for (const reqItem of requestedItems) {
        const quantity = Number(reqItem.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) {
          throw new HttpException(400, 'Each item must have a valid positive quantity');
        }

        const dbItem = reqItem.menuItemId ? menuMap.get(String(reqItem.menuItemId)) : undefined;

        if (dbItem) {
          const variant = dbItem.variants.find(v => v.label.toLowerCase() === String(reqItem.variantLabel || '').toLowerCase()) || dbItem.variants[0];

          const unitPrice = variant.price;
          billItems.push({
            menuItemId: dbItem._id,
            name: dbItem.name,
            variantLabel: variant.label,
            quantity,
            unitPrice,
            totalPrice: Math.round(quantity * unitPrice * 100) / 100,
          });
        } else {
          // Manual custom item fallback
          const name = String(reqItem.name || '').trim();
          const unitPrice = Number(reqItem.unitPrice);
          if (!name || !Number.isFinite(unitPrice) || unitPrice < 0) {
            throw new HttpException(400, 'Custom items require valid name and unitPrice');
          }
          billItems.push({
            name,
            variantLabel: String(reqItem.variantLabel || 'Regular'),
            quantity,
            unitPrice,
            totalPrice: Math.round(quantity * unitPrice * 100) / 100,
          });
        }
      }

      const subtotal = Math.round(billItems.reduce((sum, i) => sum + i.totalPrice, 0) * 100) / 100;
      const discountAmount = Math.round(subtotal * discountRate * 100) / 100;
      const taxableAmount = Math.max(0, subtotal - discountAmount);
      const taxAmount = Math.round(taxableAmount * taxRate * 100) / 100;
      const grandTotal = Math.round((taxableAmount + taxAmount) * 100) / 100;

      const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      const savedBill = await billModel.create({
        invoiceNumber,
        items: billItems,
        subtotal,
        taxRate,
        taxAmount,
        discountRate,
        discountAmount,
        grandTotal,
        rawTranscript,
        status: 'CONFIRMED',
      });

      res.status(201).json({ success: true, bill: savedBill });
    } catch (error) {
      next(error);
    }
  };

  public health = async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
    res.status(200).json({ success: true, status: 'UP', timestamp: new Date() });
  };
}

export default VoiceController;
